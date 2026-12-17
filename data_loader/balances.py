"""Reconcile signed movements between successive end-of-period observations."""

import sqlalchemy as sa

from .schema import models


def discrepancies(conn, key):
    snapshots = models["snapshots"]
    moves = models["movements"]
    q = (
        sa.select(snapshots)
        .filter_by(**key)
        .where(snapshots.c.event_time.is_not(None), snapshots.c.batch.is_(None))
        .order_by(snapshots.c.product, snapshots.c.warehouse, snapshots.c.event_time)
    )
    previous = None
    for current in conn.execute(q):
        pair = current.product, current.warehouse
        if previous and (previous.product, previous.warehouse) == pair:
            changes = (
                sa.select(moves.c.quantity)
                .filter_by(**key, product=current.product, warehouse=current.warehouse)
                .where(
                    moves.c.event_time > previous.event_time,
                    moves.c.event_time <= current.event_time,
                    moves.c.deleted.is_not(True),
                    moves.c.posted.is_not(False),
                )
            )
            expected = previous.quantity + sum(conn.scalars(changes))
            if expected != current.quantity:
                yield current.id, expected - current.quantity
        previous = current


def compare_stock(conn, key, rows, mapping, zone):
    """Compare all active ledger pairs against a sparse current balance register."""
    from decimal import Decimal, localcontext

    from .mapping import normalize

    moves = models["movements"]
    ledger = {}
    source = {}
    with localcontext() as ctx:
        ctx.prec = 50
        for r in conn.execute(
            sa.select(moves)
            .filter_by(**key)
            .where(moves.c.posted.is_not(False), moves.c.deleted.is_not(True))
        ):
            pair = r.warehouse, r.product
            ledger[pair] = ledger.get(pair, Decimal(0)) + r.quantity
        for row in rows:
            v = normalize("snapshots", mapping, row, zone, id="balance")
            pair = v["warehouse"], v["product"]
            if pair in source:
                raise ValueError("duplicate balance key")
            source[pair] = v["quantity"]
        result = []
        for w, p in sorted(ledger.keys() | source.keys()):
            actual = ledger.get((w, p), Decimal(0))
            expected = source.get((w, p), Decimal(0))
            result.append(
                dict(
                    warehouse=w,
                    product=p,
                    calculated=str(actual),
                    source=str(expected),
                    delta=str(actual - expected),
                    matched=actual == expected,
                )
            )
        return result


def compare_documents(conn, key, recorder, *, sales):
    """Compare document lines and signed movements in matching business units."""
    from collections import defaultdict
    from decimal import Decimal

    header, item, direction, doc_key, qty_key, move_key = (
        ("receipts", "receipt_items", "Expense", "receipt", "sold", "issued")
        if sales
        else (
            "invoices",
            "invoice_items",
            "Receipt",
            "invoice",
            "purchased",
            "received",
        )
    )
    h, l, m = models[header], models[item], models["movements"]
    quantities = defaultdict(Decimal)
    moved = defaultdict(Decimal)
    amount = Decimal(0)
    lines = 0
    scope = (h.c.tenant == key["tenant"], h.c.source == key["source"])
    q = (
        sa.select(h.c.id, h.c.warehouse, l.c.product, l.c.quantity, l.c.amount)
        .select_from(h.join(l))
        .where(*scope, h.c.posted.is_(True), h.c.deleted.is_not(True))
    )
    for doc, w, p, qty, value in conn.execute(q):
        quantities[doc, w, p] += qty
        amount += value
        lines += 1
    count = 0
    # Keep unmatched active movements visible even if their document was unposted.
    for row in conn.execute(
        sa.select(m)
        .filter_by(**key, posted=True, direction=direction, recorder_type=recorder)
        .where(m.c.deleted.is_not(True))
    ):
        moved[row.recorder, row.warehouse, row.product] += (
            -row.quantity if sales else row.quantity
        )
        count += 1
    groups = quantities.keys() | moved.keys()
    differences = [
        {
            doc_key: k[0],
            "warehouse": k[1],
            "product": k[2],
            qty_key: str(quantities[k]) if k in quantities else None,
            move_key: str(moved[k]) if k in moved else None,
        }
        for k in sorted(groups)
        if quantities.get(k) != moved.get(k)
    ]
    return {
        header: len({k[0] for k in quantities}),
        "excluded_unposted": conn.scalar(
            sa.select(sa.func.count())
            .select_from(h)
            .where(*scope, h.c.posted.is_(False))
        ),
        "lines": lines,
        "movements": count,
        "groups": len(groups),
        qty_key: str(sum(quantities.values())),
        move_key: str(sum(moved.values())),
        "amount": str(amount),
        "differences": differences,
    }
