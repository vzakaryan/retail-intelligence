import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch
from decimal import Decimal
from fastapi.testclient import TestClient
from one_c_client import OneCClient, OneCError
from pull_data import inventory
from get_receipts import receipt_rows
import webhook_receiver as receiver


class ExampleTests(unittest.TestCase):
    def test_inventory_ignores_inactive(self):
        row = {"Active": True, "Warehouse_Key": "w", "Product_Key": "p"}
        movements = [{"RecordSet": [dict(row, RecordType="Receipt", Quantity="100"),
                                   dict(row, RecordType="Expense", Quantity="7"),
                                   dict(row, RecordType="Expense", Quantity="50", Active=False)]}]
        self.assertEqual(inventory(movements), {("w", "p"): Decimal(93)})

    def test_read_receipts(self):
        client = Mock()
        sale = {"Ref_Key": "s1", "Number": "1", "Date": "2026-12-17T10:00:00",
                "Posted": True, "DeletionMark": False, "DataVersion": "v1",
                "Warehouse_Key": "w", "Products": [
                    {"Product_Key": "p", "Quantity": "7", "Price": "300", "Amount": "2100"}]}
        client.list.side_effect = [[{"Ref_Key": "p", "Description": "Milk"}],
                                   [{"Ref_Key": "w", "Description": "Store"}],
                                   [sale, dict(sale, Posted=False), dict(sale, DeletionMark=True)]]
        receipts = list(receipt_rows(client))
        self.assertEqual(len(receipts), 1)
        self.assertEqual(receipts[0]["total"], "2100")
        self.assertEqual(receipts[0]["items"][0]["product"], "Milk")

    def test_pagination(self):
        client = OneCClient()
        with patch.object(client, "request", side_effect=[
            {"value": [{"Ref_Key": "a"}], "odata.nextLink": "?$skip=1"},
            {"value": [{"Ref_Key": "b"}]},
        ]) as req:
            self.assertEqual(len(list(client.list("Catalog_Products", page_size=1))), 2)
            self.assertIn("Catalog_Products?$skip=1", req.call_args.args[0])

    def test_target_and_url_guards(self):
        c = OneCClient("https://example.com/retail/odata/standard.odata")
        with self.assertRaises(OneCError):
            c.create_demo("Catalog_Products", {})
        with self.assertRaises(OneCError):
            c._url("https://other.example/secret")
        with self.assertRaises(ValueError):
            OneCClient("http://example.com/retail/odata")

    def test_webhook_auth_and_idempotency(self):
        test_event = json.loads((Path(__file__).resolve().parents[1] / "sample_event.json").read_text())
        with tempfile.TemporaryDirectory() as temp, patch.object(receiver, "DB", Path(temp) / "inbox.db"), patch.object(receiver, "TOKEN", "test"):
            api = TestClient(receiver.app)
            url = "/api/v1/integrations/1c/events"
            headers = {"Authorization": "Bearer test"}
            self.assertEqual(api.post(url, json=test_event).status_code, 401)
            self.assertEqual(api.post(url, json=test_event, headers=headers).json(), {"accepted": True, "duplicate": False})
            self.assertEqual(api.post(url, json=test_event, headers=headers).json(), {"accepted": True, "duplicate": True})
            test_event["payload"]["warehouse_id"] = "different"
            self.assertEqual(api.post(url, json=test_event, headers=headers).status_code, 409)


if __name__ == "__main__":
    unittest.main()
