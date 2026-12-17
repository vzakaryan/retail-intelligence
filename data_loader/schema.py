from decimal import Decimal

import sqlalchemy as s
from sqlalchemy.types import TypeDecorator


class Exact(TypeDecorator):
    impl = s.Numeric(28, 8)
    cache_ok = True

    def load_dialect_impl(self, d):
        return d.type_descriptor(s.String() if d.name == "sqlite" else s.Numeric(28, 8))

    def process_bind_param(self, v, d):
        return str(v) if v is not None and d.name == "sqlite" else v

    def process_result_value(self, v, d):
        return Decimal(v) if v is not None else None


meta = s.MetaData()


def table(label, keys, **fields):
    return s.Table(
        label,
        meta,
        *[s.Column(k, s.String, primary_key=True) for k in keys.split()],
        *[s.Column(k, t) for k, t in fields.items()],
    )


T = s.String
scope = "tenant source"
tenants = table("tenants", "tenant")
sources = table("sources", scope, kind=T)
sources.append_constraint(s.ForeignKeyConstraint(["tenant"], ["tenants.tenant"]))
state = table(
    "checkpoints",
    scope + " entity",
    schema_hash=T,
    marker=T,
    fingerprint=T,
    version=T,
    success=T,
)
profiles = table("profiles", scope + " version", config=s.JSON)
runs = table("runs", scope + " run", started=T, metrics=s.JSON)
audit = table(
    "validation",
    scope + " run seq",
    entity=T,
    record_hash=T,
    reason=T,
    raw=s.JSON,
    at=T,
)
inbox = table("inbox", scope + " event", payload=s.JSON, processed=s.Boolean)
definitions = {
    "stores": "name",
    "warehouses": "name store",
    "locations": "name warehouse",
    "categories": "name",
    "units": "name",
    "products": "name code category unit",
    "barcodes": "product barcode",
    "suppliers": "name",
    "receipts": "warehouse total",
    "returns": "receipt product quantity amount",
    "orders": "supplier warehouse",
    "order_items": "order product quantity unit_price",
    "invoices": "supplier warehouse total number",
    "invoice_items": "invoice product quantity unit_price amount line_number",
    "receipt_items": "receipt product quantity unit_price amount",
    "movements": "product warehouse quantity recorder recorder_type direction",
    "transfers": "product warehouse destination quantity",
    "write_offs": "product warehouse quantity",
    "snapshots": "product warehouse quantity reserved available batch",
    "batches": "product expiry",
    "promotions": "product start end",
    "prices": "product unit_price",
    "lead_times": "supplier product days",
    "deliveries": "supplier warehouse order",
}
refs = dict(
    store="stores",
    warehouse="warehouses",
    destination="warehouses",
    product="products",
    receipt="receipts",
    category="categories",
    unit="units",
    supplier="suppliers",
    order="orders",
    invoice="invoices",
    batch="batches",
)
numbers = "total quantity amount reserved available unit_price days".split()
models = {}
for name, fields in definitions.items():
    t = models[name] = table(
        name,
        scope + " id",
        uid=T,
        business_id=T,
        run=T,
        ingested=T,
        version=T,
        modified=T,
        event_time=T,
        business_date=s.Date,
        currency=T,
        posted=s.Boolean,
        deleted=s.Boolean,
        **{
            k: Exact
            if k in numbers
            else s.Date
            if k in ("expiry", "start", "end")
            else T
            for k in fields.split()
        },
    )
    t.append_constraint(
        s.ForeignKeyConstraint(
            ["tenant", "source"], ["sources.tenant", "sources.source"]
        )
    )
    s.Index("ix_" + name, t.c.tenant, t.c.source, t.c.event_time)
    for k in fields.split():
        if k in refs:
            t.append_constraint(
                s.ForeignKeyConstraint(
                    ["tenant", "source", k],
                    [refs[k] + "." + x for x in ("tenant", "source", "id")],
                )
            )
required = {
    k: {
        "id",
        *(
            "name".split()
            if "name" in v.split()
            else [
                x
                for x in v.split()
                if x
                in (
                    "warehouse",
                    "product",
                    "quantity",
                    "receipt",
                    "invoice",
                    "order",
                    "supplier",
                    "destination",
                )
            ]
        ),
    }
    for k, v in definitions.items()
}
required["receipts"].add("event_time")
required["receipt_items"].update(["amount", "unit_price"])

required["invoices"].remove("supplier")
required["invoices"].add("event_time")
required["invoice_items"].update(["amount", "unit_price"])
