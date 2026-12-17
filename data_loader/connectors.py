import csv
import hashlib
import importlib
import os
import time
from decimal import Decimal
from itertools import islice
from urllib.parse import urljoin
from uuid import UUID
from xml.etree import ElementTree

import httpx
import ijson
import openpyxl
import sqlalchemy as sa

from .mapping import to_guid


def shape(rows):
    return {k: type(v).__name__ for row in rows for k, v in row.items()}


class Connector:
    retries = 0
    window = (None, None)

    def bounds(self, e):
        from datetime import datetime
        from zoneinfo import ZoneInfo

        from .mapping import stamp

        field = e.mapping.get("event_time")
        if isinstance(field, str) and "." not in field:
            for op, limit in zip(("ge", "lt"), self.window):
                if limit:
                    local = (
                        datetime.fromisoformat(stamp(limit, self.a.timezone))
                        .astimezone(ZoneInfo(self.a.timezone))
                        .replace(tzinfo=None)
                    )
                    yield field, op, local

    def __init__(self, c, base):
        self.c = c
        self.a = c.source
        self.base = base

    def rows(self, e, since=None):
        raise NotImplementedError

    def discover(self):
        return {
            e.entity: shape(islice(self.rows(e), 10)) for e in self.c.entities.values()
        }

    def close(self):
        pass


class Files(Connector):
    def discover(self):
        return {
            (e.entity + "#" + e.sheet if e.sheet else e.entity): shape(
                islice(self.rows(e), 10)
            )
            for e in self.c.entities.values()
        }

    def fingerprint(self, e):
        with (self.base / e.entity).open("rb") as f:
            return hashlib.file_digest(f, "sha256").hexdigest()

    def rows(self, e, since=None):
        p = self.base / e.entity
        with p.open("rb") as f:
            if p.suffix.lower() == ".json":
                if f.read(256).lstrip()[:1] != b"[":
                    raise ValueError("expected JSON array")
                f.seek(0)
                yield from ijson.items(f, "item")
                return
            book = None
            try:
                if p.suffix.lower() == ".xlsx":
                    book = openpyxl.load_workbook(f, read_only=True, data_only=True)
                    data = (book[e.sheet] if e.sheet else book.active).values
                else:
                    import io

                    data = csv.reader(
                        io.TextIOWrapper(f, encoding=e.encoding), delimiter=e.delimiter
                    )
                keys = next(islice(data, e.header - 1, None), None)
                if not keys or len(set(keys)) != len(keys):
                    raise ValueError("invalid header")
                for row in data:
                    yield dict(zip(keys, row, strict=True))
            finally:
                if book:
                    book.close()


class OData(Connector):
    def __init__(self, c, base):
        super().__init__(c, base)
        self.root = self.a.url.rstrip("/") + "/"
        self.client = httpx.Client(
            timeout=self.a.timeout,
            auth=(os.environ["ONEC_USERNAME"], os.environ["ONEC_PASSWORD"])
            if "ONEC_USERNAME" in os.environ
            else None,
        )

    def close(self):
        self.client.close()

    def read(self, path, params=None):
        url = urljoin(self.root, path)
        if not url.startswith(self.root) or "%2e" in url.lower().split("?")[0]:
            raise ValueError("unsafe link")
        for i in range(self.a.retries + 1):
            try:
                r = self.client.get(url, params=params)
                r.raise_for_status()
                return r
            except (httpx.TransportError, httpx.HTTPStatusError) as ex:
                if (
                    i == self.a.retries
                    or getattr(ex, "response", None) is not None
                    and ex.response.status_code not in (429, 500, 502, 503, 504)
                ):
                    raise
                self.retries += 1
                time.sleep(2**i)

    def discover(self):
        root = ElementTree.fromstring(self.read("$metadata").content)
        types = {
            t.get("Name"): {
                p.get("Name"): p.get("Type") for p in t.findall("{*}Property")
            }
            for t in root.findall(".//{*}EntityType")
        }
        return {
            x.get("Name"): types.get(x.get("EntityType").split(".")[-1], {})
            for x in root.findall(".//{*}EntitySet")
        } or types

    def rows(self, e, since=None):
        filters = [
            k
            + " eq "
            + (
                str(v).lower()
                if not isinstance(v, str)
                else "'" + v.replace("'", "''") + "'"
            )
            for k, v in e.filters.items()
        ]
        if since:
            filters.append(f"{e.cursor} ge datetime'{since}'")
        for field, op, limit in self.bounds(e):
            filters.append(f"{field} {op} datetime'{limit.isoformat()}'")
        params = {"$format": "json", "$top": self.a.batch}
        if filters:
            params["$filter"] = " and ".join(filters)
        if e.order:
            params["$orderby"] = e.order
        path = e.entity
        last = None
        skip = 0
        seen = set()
        while True:
            r = self.read(path, params)
            page = r.json(parse_float=Decimal)
            rows = page["value"]
            if rows and last == rows:
                raise ValueError("repeated page")
            last = rows
            for row in rows:
                if e.detail:
                    ref = UUID(row[e.detail])
                    row = self.read(
                        f"{e.entity}(guid'{ref}')", {"$format": "json"}
                    ).json(parse_float=Decimal)
                yield row
            nxt = (
                page.get("odata.nextLink")
                or page.get("@odata.nextLink")
                or page.get("__next")
            )
            if nxt:
                path = urljoin(str(r.url), nxt)
                if path in seen:
                    raise ValueError("pagination cycle")
                seen.add(path)
                params = None
            elif params and len(rows) == self.a.batch:
                skip += len(rows)
                params["$skip"] = skip
            else:
                return


class SQL(Connector):
    """Only DBA-approved reporting tables/views. Joins belong in views."""

    def __init__(self, c, base, reporting_url=None):
        super().__init__(c, base)
        url = sa.make_url(reporting_url or os.environ["REPORTING_DB"])
        args = {
            "postgresql": {
                "connect_timeout": self.a.timeout,
                "options": f"-c default_transaction_read_only=on -c statement_timeout={1000 * self.a.timeout}",
            },
            "mssql": {"timeout": self.a.timeout},
            "sqlite": {},
        }[url.get_backend_name()]
        self.db = sa.create_engine(url, connect_args=args, pool_pre_ping=True)

    def close(self):
        self.db.dispose()

    def discover(self):
        i = sa.inspect(self.db)
        out = {}
        for schema in {e.db_schema for e in self.c.entities.values()} or {None}:
            for name in i.get_table_names(schema) + i.get_view_names(schema):
                out[(schema + "." if schema else "") + name] = {
                    x["name"]: str(x["type"]) for x in i.get_columns(name, schema)
                }
        return out

    def rows(self, e, since=None):
        for table in [e.entity, *e.union]:
            yield from self.table_rows(e, table, since)

    def table_rows(self, e, table, since):
        t = sa.Table(table, sa.MetaData(), schema=e.db_schema, autoload_with=self.db)
        lines = None
        if e.items and e.items.table:
            lines = sa.Table(
                e.items.table, sa.MetaData(), schema=e.db_schema, autoload_with=self.db
            )
        q = sa.select(t).filter_by(**e.filters)
        names = set(t.c.keys())
        for lookup in e.lookups:
            if names.intersection(lookup.fields):
                raise ValueError("duplicate lookup alias")
            names.update(lookup.fields)
            other = sa.Table(
                lookup.table, sa.MetaData(), schema=e.db_schema, autoload_with=self.db
            ).alias()
            q = q.outerjoin_from(
                t, other, t.c[lookup.local] == other.c[lookup.remote]
            ).add_columns(
                *(other.c[field].label(alias) for alias, field in lookup.fields.items())
            )
        if since:
            q = q.where(t.c[e.cursor] >= since)
        for field, op, limit in self.bounds(e):
            q = q.where(t.c[field] >= limit if op == "ge" else t.c[field] < limit)
        if e.order:
            q = q.order_by(*[t.c[x.strip()] for x in e.order.split(",")])
        with self.db.connect() as d:
            if self.db.dialect.name == "sqlite":
                d.exec_driver_sql("PRAGMA query_only=ON")
            for r in d.execution_options(yield_per=self.a.batch).execute(q).mappings():
                row = dict(r)
                if lines is not None:
                    ref = e.mapping["id"]
                    parent = row[ref if isinstance(ref, str) else ref.path]
                    stmt = sa.select(lines).where(lines.c[e.items.parent] == parent)
                    if e.items.order:
                        stmt = stmt.order_by(lines.c[e.items.order])
                    with self.db.connect() as child:
                        row[e.items.section] = [
                            dict(x) for x in child.execute(stmt).mappings()
                        ]
                yield row


reader = importlib.import_module("examples.1c.read_receipts_from_1cd")


class Offline(Connector):
    def __init__(self, c, base):
        super().__init__(c, base)
        p = (base / self.a.path).resolve()
        if (
            not self.a.offline_copy
            or p.name.lower() == "1cv8.1cd"
            or p.suffix.lower() != ".1cd"
        ):
            raise ValueError("offline copy only")
        from onec_dtools import DatabaseReader

        self.file = p.open("rb")
        try:
            if self.file.read(8) != b"1CDBMSV8":
                raise ValueError()
            self.file.seek(0)
            self.db = DatabaseReader(self.file)
            if str(self.db.version) != "8.3.8.0":
                raise ValueError()
        except Exception as ex:
            self.close()
            raise ValueError("unsupported 1CD format") from ex

    def close(self):
        self.file.close()

    def discover(self):
        return {
            name: dict.fromkeys(self.db.tables[name].fields, "physical")
            for name in self.db.tables.keys()
            if name.startswith(("_DOCUMENT", "_REFERENCE", "_ACCUMRG"))
        }

    def rows(self, e, since=None):
        if (
            e.entity not in self.db.tables
            or e.items
            and e.items.table not in self.db.tables
        ):
            raise ValueError("incompatible physical schema")
        for header in reader.read_table(self.db, e.entity):
            if e.items:
                spec = e.mapping["id"]
                ref = to_guid(header[spec.path])
                header[e.items.section] = [
                    r
                    for r in reader.read_table(self.db, e.items.table)
                    if to_guid(r[e.items.parent]) == ref
                ]
            yield header


class Inbox(Connector):
    def discover(self):
        return {"inbox": {"event": "string", "payload": "object"}}

    def rows(self, e, since=None):
        from .schema import inbox

        q = sa.select(inbox).filter_by(
            tenant=self.a.tenant_id, source=self.a.source_id, processed=False
        )
        for r in self.connection.execute(q):
            yield dict(r.payload, _event=r.event)


def enqueue(db, tenant, source, event, payload):
    from sqlalchemy.dialects import postgresql, sqlite

    from .schema import inbox

    if not event or not isinstance(payload, dict):
        raise ValueError("invalid event")
    with db.begin() as d:
        stmt = (
            (sqlite if d.dialect.name == "sqlite" else postgresql)
            .insert(inbox)
            .values(
                tenant=tenant,
                source=source,
                event=event,
                payload=payload,
                processed=False,
            )
        )
        created = d.execute(stmt.on_conflict_do_nothing()).rowcount == 1
        if not created:
            prior = d.scalar(
                sa.select(inbox.c.payload).filter_by(
                    tenant=tenant, source=source, event=event
                )
            )
            if prior != payload:
                raise ValueError("event conflict")
        return created


registry = {
    "file": Files,
    "1c_odata": OData,
    "sql": SQL,
    "1cd_offline": Offline,
    "inbox": Inbox,
}
