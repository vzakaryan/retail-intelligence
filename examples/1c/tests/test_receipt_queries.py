import unittest
from datetime import datetime
from io import StringIO
from unittest.mock import Mock, patch
from contextlib import redirect_stdout

from one_c_client import OneCClient
from receipt_queries import (
    ENTITY, ORDER, POSTED, get_latest_receipts, get_recent_receipts, print_receipts,
)


def doc(ref, date, *, posted=True, deleted=False):
    return {
        "Ref_Key": ref, "Date": date, "Posted": posted, "DeletionMark": deleted,
        "Number": ref, "Warehouse_Key": "store",
        "Products": [{"Product_Key": "product", "Quantity": "7", "Price": "300", "Amount": "2100.25"}],
    }


class ReceiptQueriesTests(unittest.TestCase):
    def test_last_ten_only_requests_first_ten_and_reads_details(self):
        rows = [doc(str(i), f"2026-12-17T19:00:{59-i:02d}") for i in range(12)]
        client = Mock()
        client.list.return_value = iter(rows)
        client.get.side_effect = lambda entity, ref: next(row for row in rows if row["Ref_Key"] == ref)
        actual = get_latest_receipts(client)
        self.assertEqual(len(actual), 10)
        self.assertEqual(client.get.call_count, 10)
        client.list.assert_called_once_with(ENTITY, filters=POSTED, order_by=ORDER, page_size=10)
        self.assertEqual([r["Ref_Key"] for r in actual], [str(i) for i in range(10)])

    def test_unordered_results_trigger_scan(self):
        older, newer = doc("old", "2021-09-18T00:00:00"), doc("new", "2026-12-16T18:53:38")
        client = Mock()
        client.list.side_effect = [iter([older, newer]), iter([older, newer])]
        client.get.side_effect = lambda entity, ref: {"old": older, "new": newer}[ref]
        with self.assertWarns(UserWarning):
            actual = get_latest_receipts(client)
        self.assertEqual([r["Ref_Key"] for r in actual], ["new", "old"])
        self.assertEqual(client.list.call_count, 2)

    def test_recent_filters_window_pages_and_drafts(self):
        now = datetime(2026, 12, 17, 19, 10)
        rows = [
            doc("end", "2026-12-17T19:10:00"),
            doc("start", "2026-12-17T19:00:00"),
            doc("old", "2026-12-17T18:59:59"),
            doc("future", "2026-12-17T19:10:01"),
            doc("draft", "2026-12-17T19:05:00", posted=False),
            doc("deleted", "2026-12-17T19:05:00", deleted=True),
        ]
        client = Mock()
        client.list.return_value = iter(rows)
        client.get.side_effect = lambda entity, ref: next(row for row in rows if row["Ref_Key"] == ref)
        window, actual = get_recent_receipts(client, 10, now=now, page_size=2)
        self.assertEqual(window, (datetime(2026, 12, 17, 19, 0), now))
        self.assertEqual([r["Ref_Key"] for r in actual], ["end", "start"])
        client.list.assert_called_once_with(
            ENTITY, filters=POSTED + " and Date ge datetime'2026-12-17T19:00:00' and Date le datetime'2026-12-17T19:10:00'",
            order_by=ORDER, page_size=2)

    def test_recent_retrieves_multiple_pages_with_real_client(self):
        rows = [doc("a", "2026-12-17T19:09:00"), doc("b", "2026-12-17T19:08:00"),
                doc("c", "2026-12-17T19:07:00")]
        client = OneCClient()
        with patch.object(client, "request", side_effect=[
            {"value": rows[:2]}, rows[0], rows[1],
            {"value": rows[2:]}, rows[2],
        ]) as request:
            _, actual = get_recent_receipts(client, 10, now=datetime(2026,12,17,19,10), page_size=2)
        self.assertEqual(len(actual), 3)
        self.assertEqual(request.call_args_list[3].kwargs["params"]["$skip"], 2)

    def test_skip_unposted_after_details_and_decimal_output(self):
        row = doc("a", "2026-12-17T19:05:00")
        client = Mock()
        client.list.return_value = iter([row])
        client.get.return_value = dict(row, Posted=False)
        self.assertEqual(get_latest_receipts(client), [])
        output = StringIO()
        with redirect_stdout(output):
            print_receipts([row])
        self.assertIn("TOTAL: 2100.25", output.getvalue())
        with redirect_stdout(output):
            print_receipts([])
        self.assertIn("Receipts found: 0", output.getvalue())


if __name__ == "__main__":
    unittest.main()
