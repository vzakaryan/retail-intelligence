"""Read-only receipt queries using the same OData pattern as the live experiment."""
from datetime import datetime, timedelta
from decimal import Decimal
from itertools import islice
from warnings import warn
from zoneinfo import ZoneInfo

from one_c_client import DEMO_ENTITIES, OneCClient

ENTITY = DEMO_ENTITIES["sales"]
POSTED = "Posted eq true and DeletionMark eq false"
ORDER = "Date desc,Ref_Key desc"


def is_posted(doc):
    return doc["Posted"] is True and doc["DeletionMark"] is False


def document_date(doc):
    date = datetime.fromisoformat(doc["Date"])
    if date.tzinfo is not None:
        raise ValueError("Expected a timezone-free 1C document Date")
    return date


def newest_first(documents):
    return sorted(documents, key=lambda d: (document_date(d), d["Ref_Key"]), reverse=True)


def get_receipt_details(client, ref):
    return client.get(ENTITY, ref)


def _details(client, rows, window=None):
    """Refetch complete documents, just as in the original requests example."""
    result = []
    seen = set()
    for row in rows:
        ref = row["Ref_Key"]
        if ref in seen or not is_posted(row):
            continue
        seen.add(ref)
        document = get_receipt_details(client, ref)
        # A document may have changed between list and detail requests.
        if not is_posted(document):
            continue
        if window and not window[0] <= document_date(document) <= window[1]:
            continue
        result.append(document)
    return newest_first(result)


def get_latest_receipts(client, limit=10, *, scan=False):
    """Ask 1C for newest posted receipts; optionally scan the small demo locally."""
    if limit < 1:
        raise ValueError("limit must be positive")
    if scan:
        rows = list(client.list(ENTITY, filters=POSTED, order_by=ORDER))
    else:
        rows = list(islice(client.list(ENTITY, filters=POSTED,
                                      order_by=ORDER, page_size=limit), limit))
        dates = [document_date(row) for row in rows]
        if dates != sorted(dates, reverse=True):
            warn("1C did not return descending dates; scanning the demo to select the latest receipts.")
            rows = list(client.list(ENTITY, filters=POSTED, order_by=ORDER))
    selected = newest_first(row for row in rows if is_posted(row))[:limit]
    return _details(client, selected)


def receipt_window(minutes, timezone=None, now=None):
    """Calculate inclusive document-date bounds in the configured 1C local time."""
    if minutes < 1:
        raise ValueError("minutes must be positive")
    if now is None:
        now = datetime.now(ZoneInfo(timezone)) if timezone else datetime.now()
    end = now.replace(tzinfo=None, microsecond=0)
    return end - timedelta(minutes=minutes), end


def get_recent_receipts(client, minutes, *, timezone=None, now=None, page_size=500):
    start, end = receipt_window(minutes, timezone, now)
    criteria = (
        f"{POSTED} and Date ge datetime'{start.isoformat(timespec='seconds')}'"
        f" and Date le datetime'{end.isoformat(timespec='seconds')}'"
    )
    # Filter at the server, but retrieve all matching pages, not only the first 10.
    rows = client.list(ENTITY, filters=criteria, order_by=ORDER, page_size=page_size)
    matching = (row for row in rows
                if is_posted(row) and start <= document_date(row) <= end)
    return (start, end), _details(client, matching, (start, end))


def print_receipts(documents):
    print("Receipts found:", len(documents))
    for document in documents:
        total = Decimal("0")
        print("\n" + "=" * 60)
        print("Receipt ID:", document["Ref_Key"])
        print("Number:", document["Number"])
        print("Date:", document["Date"])
        print("Warehouse:", document["Warehouse_Key"])
        print("Posted:", document["Posted"])
        print("-" * 60)
        for item in document["Products"]:
            quantity = Decimal(str(item["Quantity"]))
            price = Decimal(str(item["Price"]))
            amount = Decimal(str(item["Amount"]))
            total += amount
            print("Product:", item["Product_Key"])
            print("Quantity:", quantity)
            print("Price:", price)
            print("Amount:", amount)
            print("-" * 30)
        print("TOTAL:", total)
