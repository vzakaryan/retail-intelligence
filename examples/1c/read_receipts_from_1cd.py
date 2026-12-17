"""Experimental read-only receipt reader for an OFFLINE COPY of RetailTest.1CD."""
import argparse
from collections import defaultdict
from datetime import datetime, timedelta
from decimal import Decimal
import json
from pathlib import Path
from uuid import UUID

DEFAULT_PATH = Path.home() / "Documents/RetailTest_copy.1CD"
SALES_TABLE = "_DOCUMENT55"
SALES_LINES_TABLE = "_DOCUMENT55_VT57"
BUSINESS_TABLES = ("_REFERENCE34", "_REFERENCE38", "_REFERENCE39",
                   "_DOCUMENT41", "_DOCUMENT41_VT43", SALES_TABLE,
                   SALES_LINES_TABLE, "_ACCUMRG49", "_ACCUMRGT53")


def to_guid(value):
    """Decode the internal reference byte order observed in this demo."""
    raw = bytes(value).hex() if isinstance(value, (bytes, bytearray, memoryview)) else str(value)
    if len(raw) != 32:
        raise ValueError(f"Expected a 16-byte 1C reference, got {raw!r}")
    return str(UUID(f"{raw[24:32]}-{raw[20:24]}-{raw[16:20]}-{raw[:4]}-{raw[4:16]}"))


def read_table(db, name):
    """Return populated physical table rows; no live SQL access."""
    return (row.as_dict() for row in db.tables[name] if not row.is_empty)


def get_receipts(db, limit=10, *, minutes=None, now=None):
    """Select posted sales and join their product lines via the parent GUID."""
    if limit is not None and limit < 1:
        raise ValueError("limit must be positive")
    if minutes is not None and minutes < 1:
        raise ValueError("minutes must be positive")

    end = now or datetime.now()
    start = end - timedelta(minutes=minutes) if minutes is not None else None
    headers = [
        doc for doc in read_table(db, SALES_TABLE)
        if doc["_POSTED"] is True and doc["_MARKED"] is False
        and (start is None or start <= doc["_DATE_TIME"] <= end)
    ]
    headers.sort(key=lambda doc: (doc["_DATE_TIME"], to_guid(doc["_IDRREF"])), reverse=True)
    headers = headers if limit is None else headers[:limit]

    selected = {to_guid(doc["_IDRREF"]) for doc in headers}
    items_by_receipt = defaultdict(list)
    for row in read_table(db, SALES_LINES_TABLE):
        receipt_id = to_guid(row["_DOCUMENT55_IDRREF"])
        if receipt_id in selected:
            items_by_receipt[receipt_id].append({
                "line_number": row["_LINENO58"],
                "product_id": to_guid(row["_FLD59RREF"]),
                "quantity": Decimal(str(row["_FLD60"])),
                "price": Decimal(str(row["_FLD61"])),
                "amount": Decimal(str(row["_FLD62"])),
            })

    results = []
    for doc in headers:
        receipt_id = to_guid(doc["_IDRREF"])
        items = sorted(items_by_receipt[receipt_id], key=lambda row: row["line_number"])
        results.append({
            "receipt_id": receipt_id,
            "number": doc["_NUMBER"],
            "date": doc["_DATE_TIME"].isoformat(),
            "warehouse_id": to_guid(doc["_FLD56RREF"]),
            "posted": doc["_POSTED"],
            "items": items,
            "total": sum((row["amount"] for row in items), Decimal("0")),
        })
    return results


def inspect_business_tables(db):
    print("Database format:", db.version)
    print("Page size:", db.page_size)
    print("Number of tables:", len(db.tables))
    for name in BUSINESS_TABLES:
        if name not in db.tables:
            print(f"{name}: not present")
        else:
            print(name, list(db.tables[name].fields))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--db", type=Path, default=DEFAULT_PATH, help="Path to a separately copied .1CD file")
    cli.add_argument("--limit", type=int, default=None, help="Limit receipt count (default: 10, or all within --minutes)")
    cli.add_argument("--minutes", type=int, help="Filter by local 1C document Date in the last X minutes")
    cli.add_argument("--inspect", action="store_true", help="Display only known business table fields")
    args = cli.parse_args()
    if args.limit is not None and args.limit < 1 or args.minutes is not None and args.minutes < 1:
        cli.error("--limit and --minutes must be positive")
    path = args.db.expanduser().resolve()
    if path.name.lower() == "1cv8.1cd":
        cli.error("Use a separately named offline database copy, not the original 1Cv8.1CD")
    if path.suffix.lower() != ".1cd" or not path.is_file():
        cli.error(f"Offline .1CD copy not found: {path}")
    try:
        from onec_dtools import DatabaseReader
    except ModuleNotFoundError:
        cli.error("Install optional parser: python -m pip install --no-user -r requirements-direct-db.txt")

    with path.open("rb") as file:
        db = DatabaseReader(file)
        if args.inspect:
            inspect_business_tables(db)
            return
        limit = args.limit if args.limit is not None else (10 if args.minutes is None else None)
        receipts = get_receipts(db, limit, minutes=args.minutes)

    print("Receipts found:", len(receipts))
    for receipt in receipts:
        print(json.dumps(receipt, default=str, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
