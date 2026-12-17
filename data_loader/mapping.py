import importlib
import json
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Annotated, Literal
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import yaml
from pydantic import BaseModel, ConfigDict, Field, PositiveInt, TypeAdapter

from .schema import models, numbers, required
from .transforms import numeric

to_guid = importlib.import_module("examples.1c.read_receipts_from_1cd").to_guid


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Rule(Strict):
    factor: Decimal | None = None
    multiply_by: str = ""
    subtract: str = ""
    fallback: list[str] = []
    text: Literal["upper", "lower", "strip"] | None = None
    parts: list[str] = []
    direction: str = ""
    signs: dict[str, Literal[-1, 1]] = {}
    path: str = ""
    constant: str | int | bool | None = None
    default: str | int | bool | None = None
    values: dict[str, str] | None = None
    guid: bool = False
    format: str | None = None
    decimal_comma: bool = False
    required: bool = False


Mapping = dict[str, str | Rule]


class Lines(Strict):
    section: str
    mapping: Mapping
    table: str = ""
    parent: str = ""
    order: str = ""


class Lookup(Strict):
    table: str
    local: str
    remote: str
    fields: dict[str, str] = Field(min_length=1)


class Entity(Strict):
    lookups: list[Lookup] = []
    union: list[str] = []
    group_by: list[str] = []
    consistent: list[str] = []
    json_fields: list[str] = []
    entity: str
    mapping: Mapping
    items: Lines | None = None
    detail: str = ""
    filters: dict[str, str | bool | int] = {}
    order: str = ""
    cursor: str = ""
    sheet: str = ""
    header: PositiveInt = 1
    delimiter: str = Field(",", min_length=1, max_length=1)
    encoding: str = "utf-8-sig"
    db_schema: str | None = None
    owned: bool = True


class Source(Strict):
    type: Literal["file", "1c_odata", "sql", "1cd_offline", "inbox"]
    tenant_id: str = Field(min_length=1)
    source_id: str = Field(min_length=1)
    url: str = ""
    path: str = ""
    offline_copy: bool = False
    timezone: str = "UTC"
    batch: PositiveInt = 250
    interval: PositiveInt = 300
    overlap: int = Field(300, ge=0)
    timeout: PositiveInt = 30
    retries: int = Field(2, ge=0)
    retain_days: int = Field(0, ge=0)


class Config(Strict):
    minimum_rows: dict[str, Annotated[int, Field(ge=0)]] = {}
    source: Source
    entities: dict[str, Entity] = {}
    approved: bool = False
    sales_recorder: str = ""
    purchase_recorder: str = ""
    stock_reference: Entity | None = None
    balance_check: bool = False
    revision: str = "1"
    terms: dict[str, str] = {}


def load(path, active=True, review=False):
    return validate_config(yaml.safe_load(path.read_text()), active, review)


def validate_config(data, active=True, review=False):
    c = Config.model_validate(data)
    a = c.source
    ZoneInfo(a.timezone)
    if a.type == "1c_odata":
        u = urlsplit(a.url)
        if (
            not u.hostname
            or u.username is not None
            or u.query
            or u.fragment
            or not (
                u.scheme == "https"
                or u.scheme == "http"
                and u.hostname in ("localhost", "127.0.0.1")
            )
        ):
            raise ValueError("unsafe URL")
    if a.type == "1cd_offline" and not (a.offline_copy and a.path):
        raise ValueError("offline copy required")
    if active and not ((c.approved or review) and c.entities):
        raise ValueError("review and approve mapping")
    if a.type == "inbox" and len(c.entities) != 1:
        raise ValueError("one event stream required")
    if c.stock_reference and (
        set(c.stock_reference.mapping) != {"warehouse", "product", "quantity"}
        or "movements" not in c.entities
    ):
        raise ValueError("invalid stock reference")
    for n, e in c.entities.items():
        if not e.entity or n not in models:
            raise ValueError("invalid entity")
        if e.items and e.items.table and not e.items.parent:
            raise ValueError("missing parent field")
        if (e.lookups or e.union) and a.type != "sql":
            raise ValueError("SQL transformations require sql")
        if e.group_by and (
            not e.items
            or e.items.table
            or e.cursor
            or e.union
            or e.filters
            or e.order.split(",")[: len(e.group_by)] != e.group_by
        ):
            raise ValueError("grouping requires ordered contiguous full documents")
        if e.union and (
            len(set([e.entity, *e.union])) != 1 + len(e.union)
            or e.items
            and e.items.table
        ):
            raise ValueError("invalid union")
        if e.consistent and not e.group_by:
            raise ValueError("consistent needs grouping")
        if not active and not e.mapping:
            continue
        if n in ("receipts", "invoices") and not e.items:
            raise ValueError("document section required")
        if (
            a.type == "1cd_offline"
            and e.items
            and not (
                e.items.table
                and e.items.parent
                and isinstance(e.mapping.get("id"), Rule)
                and e.mapping["id"].guid
            )
        ):
            raise ValueError("invalid physical join")
        if e.cursor in ("Date", "transaction_date"):
            raise ValueError("use modification timestamp")
        if e.items and n not in ("receipts", "invoices"):
            raise ValueError("unsupported nested document")
        for k, m in [(n, e.mapping)] + (
            [(n[:-1] + "_items", e.items.mapping)] if e.items else []
        ):
            allowed = set(models[k].c.keys()) - set(
                "tenant source run uid ingested".split()
            )
            missing = (
                required[k]
                - m.keys()
                - ({n[:-1], "id"} if e.items and k != n else set())
            )
            if missing or m.keys() - allowed:
                raise ValueError(
                    f"{k}: missing {missing}, unknown {m.keys() - allowed}"
                )
    targets = {n for n, e in c.entities.items() if e.owned}
    targets.update([n[:-1] + "_items" for n in targets if c.entities[n].items])
    if c.minimum_rows.keys() - targets:
        raise ValueError("invalid minimum_rows target")
    return c


def get(row, path):
    for key in path.split("."):
        if not isinstance(row, dict):
            return None
        row = row.get(key)
    return row


def stamp(v, zone, fmt=None):
    d = datetime.strptime(str(v), fmt) if fmt else datetime.fromisoformat(str(v))
    return (
        (d if d.tzinfo else d.replace(tzinfo=ZoneInfo(zone)))
        .astimezone(timezone.utc)
        .isoformat()
    )


def normalize(n, m, row, zone, **fixed):
    out = {}
    for k, spec in m.items():
        r = Rule(path=spec) if isinstance(spec, str) else spec
        v = get(row, r.path) if r.path else r.constant
        for path in r.fallback:
            if v not in (None, ""):
                break
            v = get(row, path)
        if r.parts:
            values = [get(row, x) for x in r.parts]
            if any(x is None or not str(x).strip() for x in values):
                raise ValueError("missing key component")
            v = json.dumps(list(map(str, values)), separators=(",", ":"))
        if v in ("", None):
            v = r.default
        if v is None:
            if r.required:
                raise ValueError("missing " + k)
            continue
        try:
            if r.values is not None:
                v = r.values[str(v)]
            if r.guid:
                v = to_guid(v)
            if k in numbers:
                v = numeric(v, r, row, get)
                if (
                    not v.is_finite()
                    or v.adjusted() >= 20
                    or v.as_tuple().exponent < -8
                ):
                    raise ValueError()
                if r.direction and r.signs[get(row, r.direction)] == -1:
                    v = v.copy_negate()
            elif k in ("posted", "deleted"):
                v = TypeAdapter(bool).validate_python(v)
            elif k in ("event_time", "modified"):
                v = stamp(v, zone, r.format)
            elif k in ("business_date", "expiry", "start", "end"):
                v = (
                    datetime.strptime(str(v), r.format).date()
                    if r.format
                    else date.fromisoformat(str(v))
                )
            else:
                if isinstance(v, (dict, list, bool)):
                    raise ValueError()
                v = str(v).strip()
                if r.text == "upper":
                    v = v.upper()
                if r.text == "lower":
                    v = v.lower()
                if not v:
                    raise ValueError()
            out[k] = v
        except (ValueError, KeyError, InvalidOperation, TypeError):
            raise ValueError("invalid " + k) from None
    out.update(fixed)
    if required[n] - out.keys():
        raise ValueError("missing " + ",".join(sorted(required[n] - out.keys())))
    if "end" in out and out["end"] < out.get("start", date.min):
        raise ValueError("date range")
    return out
