from itertools import islice

from .engine import digest
from .mapping import Entity
from .schema import required


def suggest(c, a):
    schema = a.discover()
    terms = {
        "product": "products",
        "номенклатура": "products",
        "warehouse": "warehouses",
        "склад": "warehouses",
        "salesinvoice": "receipts",
        "чекккм": "receipts",
        "receipt": "receipts",
        "store": "stores",
        "snapshot": "snapshots",
        "movement": "movements",
        **c.terms,
    }
    aliases = {
        "ref_key": "id",
        "description": "name",
        "наименование": "name",
        "количество": "quantity",
        "дата": "event_time",
        "date": "event_time",
        "warehouse_key": "warehouse",
        "склад_key": "warehouse",
        "product_key": "product",
        "posted": "posted",
        "deletionmark": "deleted",
        "price": "unit_price",
    }
    from .schema import models

    draft = {}
    report = {}
    for name, fields in schema.items():
        matching = [
            (n, e)
            for n, e in c.entities.items()
            if (e.db_schema + "." if e.db_schema else "")
            + e.entity
            + ("#" + e.sheet if e.sheet else "")
            == name
        ]
        for configured in matching or [None]:
            n = (
                configured[0]
                if configured
                else next(
                    (v for k, v in terms.items() if k.casefold() in name.casefold()),
                    None,
                )
            )
            info = report[name if len(matching) < 2 else name + "#" + n] = dict(
                fields=fields,
                keys=[x for x in fields if x.lower().endswith(("key", "id", "rref"))],
                candidate=n,
            )
            if n not in models:
                continue
            e = (
                configured[1]
                if configured
                else Entity(
                    entity=name.split(".")[-1],
                    db_schema=name.rpartition(".")[0] or None,
                    mapping={},
                )
            )
            mapping = {aliases.get(x.casefold(), x.casefold()): x for x in fields}
            mapping = {
                k: v
                for k, v in mapping.items()
                if k in models[n].c
                and k not in ("tenant", "source", "uid", "run", "ingested")
            }
            mapping.update(e.model_dump(mode="json")["mapping"])
            info["missing"] = sorted(required[n] - mapping.keys())
            if n in draft and not configured:
                continue
            draft[n] = dict(
                e.model_dump(exclude_defaults=True, mode="json"), mapping=mapping
            )
            if configured and c.source.type != "inbox":
                sample = list(islice(a.rows(e), 5))
                info["sample_count"] = len(sample)
                info["nulls"] = {
                    k: sum(r.get(k) is None for r in sample) for k in fields
                }
    # Keep explicit mappings in dependency order, including shared source tables.
    config = c.model_dump(exclude_defaults=True, mode="json")
    explicit = config.pop("entities", {})
    for n, e in explicit.items():
        if not e.get("mapping") and n in draft:
            e["mapping"] = draft[n]["mapping"]
    draft = {**draft, **explicit}
    draft = {k: draft[k] for k in dict.fromkeys([*explicit, *draft])}
    config.update(approved=False, entities=draft)
    return dict(
        fingerprint=digest(schema),
        entities=report,
        unmapped=sorted(set(models) - draft.keys()),
    ), config
