import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from itertools import islice
from uuid import uuid4
from zoneinfo import ZoneInfo

import sqlalchemy as s

from .connectors import Files
from .mapping import get, normalize, stamp
from .schema import audit, inbox, models, profiles, runs, sources, state, tenants
from .transforms import transform_rows


def now():
    return datetime.now(timezone.utc)


def digest(v):
    return hashlib.sha256(
        json.dumps(v, default=str, sort_keys=True).encode()
    ).hexdigest()


def database(url=None):
    db = s.create_engine(url or os.getenv("LOADER_DB", "sqlite:///loader.db"))
    if db.dialect.name == "sqlite":

        @s.event.listens_for(db, "connect")
        def fk(conn, _):
            conn.execute("PRAGMA foreign_keys=ON")

    from .migrations import upgrade

    upgrade(db)
    return db


def query(t, key):
    return s.select(t).filter_by(**key)


def put(d, t, key, values):
    from sqlalchemy.dialects import postgresql, sqlite

    stmt = (
        (sqlite if d.dialect.name == "sqlite" else postgresql)
        .insert(t)
        .values(**key, **values)
    )
    d.execute(
        stmt.on_conflict_do_update(index_elements=list(key), set_=values)
        if values
        else stmt.on_conflict_do_nothing()
    )


def document(n, e, row, zone):
    head = normalize(n, e.mapping, row, zone)
    parent = n[:-1]
    lines = []
    if e.items:
        data = get(row, e.items.section)
        if not isinstance(data, list):
            raise ValueError("missing lines")
        active = head.get("posted", True) and not head.get("deleted")
        if active and not data:
            raise ValueError("empty document")
        for i, x in enumerate(data):
            line = normalize(
                parent + "_items",
                e.items.mapping,
                x,
                zone,
                **{parent: head["id"]},
                id=json.dumps([head["id"], i]),
            )
            if line["quantity"] * line["unit_price"] != line["amount"]:
                raise ValueError("line amount")
            lines.append(line)
        total = sum(x["amount"] for x in lines)
        if active and head.get("total", total) != total:
            raise ValueError("receipt total")
        head.setdefault("total", total)
    return [(n, head)] + [(parent + "_items", x) for x in lines]


def persist(d, key, docs, run, check, metrics):
    for n, v in docs:
        t = models[n]
        pk = dict(key, id=v["id"])
        old = d.execute(query(t, pk)).mappings().first()
        fields = {
            k: v.get(k) for k in t.c.keys() if k not in {*pk, "uid", "run", "ingested"}
        }
        if old and all(old[k] == x for k, x in fields.items()):
            metrics["duplicates"] += 1
            continue
        if check:
            raise ValueError(
                "missing " + n
                if not old
                else "difference "
                + n
                + " "
                + ",".join(k for k, x in fields.items() if old[k] != x)
            )
        put(
            d,
            t,
            pk,
            dict(fields, uid=digest([n, pk]), run=run, ingested=now().isoformat()),
        )
        metrics["updated" if old else "inserted"] += 1
    if docs[0][0] in ("receipts", "invoices"):
        parent = docs[0][0][:-1]
        t = models[parent + "_items"]
        where = dict(key, **{parent: docs[0][1]["id"]})
        stale = t.c.id.not_in([v["id"] for _, v in docs[1:]])
        if check:
            if d.scalar(query(t, where).with_only_columns(s.func.count()).where(stale)):
                raise ValueError("extra lines")
        else:
            d.execute(t.delete().filter_by(**where).where(stale))


def _sync(db, c, adapter, mode="full", start=None, end=None, progress=None):
    a = c.source
    if start:
        stamp(start, a.timezone)
    if end:
        stamp(end, a.timezone)
    if start and end and stamp(start, a.timezone) >= stamp(end, a.timezone):
        raise ValueError("invalid range")
    adapter.window = (start, end)
    key = dict(tenant=a.tenant_id, source=a.source_id)
    run = uuid4().hex
    started = now()
    m = dict(
        extracted=0,
        inserted=0,
        updated=0,
        duplicates=0,
        failed=0,
        skipped=0,
        mode=mode,
        errors={},
    )
    version = digest(c.model_dump())
    check = mode == "reconcile"
    dry = mode == "validate"
    with db.connect() as d:
        if d.dialect.name == "sqlite":
            d.exec_driver_sql("BEGIN IMMEDIATE")
        elif not d.scalar(
            s.text("select pg_try_advisory_xact_lock(:id)"),
            dict(id=int(digest(key)[:15], 16)),
        ):
            raise RuntimeError("busy")
        put(d, tenants, dict(tenant=a.tenant_id), {})
        put(d, sources, key, dict(kind=a.type))
        put(
            d,
            profiles,
            dict(key, version=version),
            dict(config=c.model_dump(mode="json")),
        )
        if a.retain_days:
            d.execute(
                audit.update()
                .filter_by(**key)
                .where(
                    audit.c.at < (started - timedelta(days=a.retain_days)).isoformat()
                )
                .values(raw=None)
            )
        schema = adapter.discover() if a.type not in ("file", "inbox") else {}
        for n, e in c.entities.items():
            if not e.owned:
                continue
            pk = dict(key, entity=n)
            prev = d.execute(query(state, pk)).mappings().first()
            inc = mode == "incremental" and prev and prev.version == version
            name = (e.db_schema + "." if e.db_schema else "") + e.entity
            if isinstance(adapter, Files):
                fp = adapter.fingerprint(e)
                shape = sorted({k for r in islice(adapter.rows(e), 10) for k in r})
                schema_hash = digest(shape) if shape or not prev else prev.schema_hash
            else:
                schema_hash = fp = digest(
                    [
                        schema.get(name),
                        *[
                            schema.get(
                                (e.db_schema + "." if e.db_schema else "") + table
                            )
                            for table in [
                                *e.union,
                                *(lookup.table for lookup in e.lookups),
                            ]
                        ],
                        schema.get(
                            (e.db_schema + "." if e.db_schema else "") + e.items.table
                        )
                        if e.items
                        else None,
                    ]
                )
            if prev and prev.version == version and schema_hash != prev.schema_hash:
                raise ValueError("schema changed: review mapping version")
            marker = prev.marker if inc and not (start or end) else None
            since = (
                (datetime.fromisoformat(marker) - timedelta(seconds=a.overlap))
                .astimezone(ZoneInfo(a.timezone))
                .replace(tzinfo=None)
                .isoformat()
                if marker
                else None
            )
            if (
                inc
                and not (start or end)
                and isinstance(adapter, Files)
                and fp == prev.fingerprint
            ):
                m["skipped"] += 1
            else:
                before = m["failed"]
                seen = s.Table(
                    "seen_" + run + n,
                    s.MetaData(),
                    s.Column("id", s.String, primary_key=True),
                    prefixes=["TEMPORARY"],
                )
                seen.create(d)
                if a.type == "inbox":
                    adapter.connection = d
                stream = transform_rows(e, adapter.rows(e, since))
                for row in islice(stream, a.batch) if dry else stream:
                    if any(row.get(k) != v for k, v in e.filters.items()):
                        continue
                    m["extracted"] += 1
                    reason = None
                    counts = m.copy()
                    try:
                        docs = document(n, e, row, a.timezone)
                        h = docs[0][1]
                        ts = h.get("event_time")
                        if ts and (
                            (start and ts < stamp(start, a.timezone))
                            or (end and ts >= stamp(end, a.timezone))
                        ):
                            continue
                        if e.cursor:
                            if not row.get(e.cursor):
                                raise ValueError("missing cursor")
                            marker = max(marker or "", stamp(row[e.cursor], a.timezone))
                        if d.scalar(query(seen, dict(id=h["id"]))):
                            raise ValueError("duplicate source id")
                        d.execute(seen.insert().values(id=h["id"]))
                        with d.begin_nested():
                            persist(d, key, docs, run, check, m)
                            if a.type == "inbox" and not check:
                                d.execute(
                                    inbox.update()
                                    .filter_by(**key, event=row["_event"])
                                    .values(processed=True)
                                )
                    except (ValueError, s.exc.IntegrityError) as ex:
                        m.update(counts)
                        reason = (
                            "unknown reference"
                            if isinstance(ex, s.exc.IntegrityError)
                            else str(ex)
                            if type(ex) == ValueError
                            and str(ex).startswith(
                                (
                                    "missing ",
                                    "invalid ",
                                    "duplicate ",
                                    "line ",
                                    "receipt ",
                                    "difference ",
                                    "extra ",
                                    "empty ",
                                    "date ",
                                )
                            )
                            else "invalid record"
                        )
                        m["failed"] += 1
                        m["errors"][reason] = m["errors"].get(reason, 0) + 1
                    if reason or a.retain_days:
                        d.execute(
                            audit.insert().values(
                                **key,
                                run=run,
                                seq=str(m["extracted"]),
                                at=started.isoformat(),
                                entity=n,
                                record_hash=digest(row),
                                reason=reason,
                                raw=json.loads(json.dumps(row, default=str))
                                if a.retain_days
                                else None,
                            )
                        )
                    if progress and m["extracted"] % a.batch == 0:
                        progress(m.copy())
                if check and a.type != "inbox" and not start and not end:
                    count = d.scalar(
                        query(models[n], key)
                        .with_only_columns(s.func.count())
                        .where(models[n].c.id.not_in(s.select(seen.c.id)))
                    )
                    if count:
                        m["errors"]["extra " + n] = count
                        m["failed"] += count
                seen.drop(d)
                if isinstance(adapter, Files) and adapter.fingerprint(e) != fp:
                    raise RuntimeError("file changed")
                if m["failed"] > before:
                    continue
            if not (check or dry or start or end or m["failed"]):
                put(
                    d,
                    state,
                    pk,
                    dict(
                        schema_hash=schema_hash,
                        marker=marker,
                        fingerprint=fp,
                        version=version,
                        success=now().isoformat(),
                    ),
                )
        if check and not (start or end):
            from .balances import compare_documents

            for label, recorder in (
                ("purchases", c.purchase_recorder),
                ("sales", c.sales_recorder),
            ):
                if not recorder:
                    continue
                m[label] = compare_documents(d, key, recorder, sales=label == "sales")
                errors = len(m[label]["differences"])
                if errors:
                    m["errors"][
                        ("sales" if label == "sales" else "purchase")
                        + " movement mismatch"
                    ] = errors
                    m["failed"] += errors
        if check and c.stock_reference and not (start or end):
            from .balances import compare_stock

            m["stock"] = compare_stock(
                d,
                key,
                adapter.rows(c.stock_reference),
                c.stock_reference.mapping,
                a.timezone,
            )
            differences = sum(x["matched"] is False for x in m["stock"])
            if differences:
                m["errors"]["stock mismatch"] = differences
                m["failed"] += differences
        if check and c.balance_check:
            from .balances import discrepancies

            for snapshot, delta in discrepancies(d, key):
                m["failed"] += 1
                m["errors"]["stock imbalance"] = (
                    m["errors"].get("stock imbalance", 0) + 1
                )
                d.execute(
                    audit.insert().values(
                        **key,
                        run=run,
                        seq="balance" + str(m["failed"]),
                        entity="snapshots",
                        record_hash=digest(snapshot),
                        at=started.isoformat(),
                        reason="stock delta " + str(delta),
                    )
                )
        m.update(seconds=(now() - started).total_seconds(), retries=adapter.retries)
        d.execute(
            runs.insert().values(**key, run=run, started=started.isoformat(), metrics=m)
        )
        if not dry:
            d.commit()
    return m


def sync(db, c, adapter, mode="full", start=None, end=None, progress=None):
    started = now()
    try:
        return _sync(db, c, adapter, mode, start, end, progress)
    except Exception as exc:
        if mode != "validate":
            try:
                with db.begin() as d:
                    d.execute(
                        runs.insert().values(
                            tenant=c.source.tenant_id,
                            source=c.source.source_id,
                            run=uuid4().hex,
                            started=started.isoformat(),
                            metrics=dict(
                                mode=mode,
                                error=type(exc).__name__,
                                schema_changed=str(exc).startswith("schema changed"),
                                seconds=(now() - started).total_seconds(),
                                retries=adapter.retries,
                            ),
                        )
                    )
            except s.exc.SQLAlchemyError:
                pass
        raise
