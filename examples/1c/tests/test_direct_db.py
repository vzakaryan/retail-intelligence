from datetime import datetime
from decimal import Decimal
import unittest

from read_receipts_from_1cd import get_receipts, to_guid, SALES_TABLE, SALES_LINES_TABLE


class MockRow:
    def __init__(self, fields, empty=False):
        self.fields = fields
        self.is_empty = empty

    def as_dict(self):
        return self.fields


class MockDatabase:
    def __init__(self, docs, lines):
        self.tables = {
            SALES_TABLE: [MockRow(doc) for doc in docs] + [MockRow({}, empty=True)],
            SALES_LINES_TABLE: [MockRow(row) for row in lines],
        }


OLD = "83959ddc7884fe7411ec1b9e70a30bf5"
NEW = "97174ed8e7dab43811f1fa29a43da084"
DRAFT = "97174ed8e7dab43811f1fa29a4402228"
DELETED = "83959ddc7884fe7411ec1c33ca6ada0e"
PRODUCT = "97174ed8e7dab43811f1fa29a4383b12"
WAREHOUSE = "97174ed8e7dab43811f1fa29a43623a4"


def header(ref, number, date, posted=True, marked=False):
    return {"_IDRREF": bytes.fromhex(ref), "_NUMBER": number,
            "_DATE_TIME": datetime.fromisoformat(date), "_POSTED": posted,
            "_MARKED": marked, "_FLD56RREF": bytes.fromhex(WAREHOUSE)}


def line(ref, amount, qty, price, n=1):
    return {"_DOCUMENT55_IDRREF": bytes.fromhex(ref), "_LINENO58": n,
            "_FLD59RREF": bytes.fromhex(PRODUCT), "_FLD60": qty, "_FLD61": price,
            "_FLD62": amount}


def fixture():
    return MockDatabase(
        [header(OLD, "000000001", "2021-09-18T00:00:00"),
         header(NEW, "000000003", "2026-12-16T18:53:38"),
         header(DRAFT, "000000004", "2026-12-17T18:53:38", posted=False),
         header(DELETED, "000000002", "2026-12-17T18:53:39", marked=True)],
        [line(OLD, 850, 1, 850), line(NEW, 2100, 7, 300),
         line(DRAFT, 15000, 50, 300), line(DELETED, 86130, 99, 870)],
    )


class TestDirectReceipts(unittest.TestCase):
    def test_guid_matches_observed_odata_reference(self):
        self.assertEqual(to_guid(bytes.fromhex(NEW)), "a43da084-fa29-11f1-9717-4ed8e7dab438")
        self.assertEqual(to_guid(OLD), "70a30bf5-1b9e-11ec-8395-9ddc7884fe74")

    def test_posted_only_sort_join_totals(self):
        receipts = get_receipts(fixture())
        self.assertEqual([r["number"] for r in receipts], ["000000003", "000000001"])
        self.assertEqual([r["total"] for r in receipts], [Decimal(2100), Decimal(850)])
        self.assertEqual(receipts[0]["items"][0]["quantity"], Decimal(7))
        self.assertEqual(receipts[0]["warehouse_id"], "a43623a4-fa29-11f1-9717-4ed8e7dab438")

    def test_limit_and_inclusive_date_window(self):
        self.assertEqual(len(get_receipts(fixture(), limit=1)), 1)
        receipts = get_receipts(fixture(), None, minutes=5,
                                now=datetime(2026, 12, 16, 18, 58, 38))
        self.assertEqual([r["number"] for r in receipts], ["000000003"])
        self.assertEqual(get_receipts(fixture(), None, minutes=5,
                                      now=datetime(2026, 12, 17, 19, 0)), [])

    def test_multiple_lines_and_decimal(self):
        db = MockDatabase([header(NEW, "3", "2026-12-16T18:53:38")],
                          [line(NEW, "0.20", 1, "0.20", 2),
                           line(NEW, "0.10", 1, "0.10", 1)])
        receipt = get_receipts(db)[0]
        self.assertEqual(receipt["total"], Decimal("0.30"))
        self.assertEqual([row["line_number"] for row in receipt["items"]], [1, 2])


if __name__ == "__main__":
    unittest.main()
