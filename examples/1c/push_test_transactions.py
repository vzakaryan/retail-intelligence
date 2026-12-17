"""Create an isolated local smoke-test scenario; never use against a customer."""
import argparse
from datetime import datetime, timedelta
from decimal import Decimal
from uuid import uuid4
from one_c_client import OneCClient, DEMO_ENTITIES as E
from pull_data import inventory


def invoice(client, entity, warehouse, product, quantity, price, date, posted):
    doc = client.create_demo(entity, {
        "Date": date.isoformat(timespec="seconds"),
        "Warehouse_Key": warehouse,
        "Products": [{"LineNumber": "1", "Product_Key": product,
                      "Quantity": str(quantity), "Price": str(price),
                      "Amount": str(quantity * price)}],
    })
    ref = doc["Ref_Key"]
    print("Created", entity, ref, flush=True)
    if posted:
        client.post_demo_document(entity, ref)
        print("Posted", ref, flush=True)
    elif client.get(entity, ref)["Posted"]:
        raise RuntimeError("Expected an unposted draft")
    return ref


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--execute", action="store_true", help="Actually create documents in local RetailTest")
    args = parser.parse_args()
    if not args.execute:
        print("Dry run: create test warehouse and product, receive 100, sell 7, draft 50; expect 93. Use --execute to write.")
        return
    client = OneCClient.from_env()
    client._require_demo_target()
    suffix = uuid4().hex[:8]
    manufacturers = [m for m in client.list(E["manufacturers"]) if not m["DeletionMark"]]
    if not manufacturers:
        raise RuntimeError("Demo needs at least one active manufacturer")
    warehouse = client.create_demo(E["warehouses"], {"Description": f"RI_Store_{suffix}"})["Ref_Key"]
    product = client.create_demo(E["products"], {
        "Description": f"RI_Milk_{suffix}",
        "Manufacturer_Key": manufacturers[0]["Ref_Key"],
    })["Ref_Key"]
    print("Test scope:", warehouse, product, flush=True)
    now = datetime.now()
    invoice(client, E["purchases"], warehouse, product, 100, 200, now - timedelta(days=2), True)
    invoice(client, E["sales"], warehouse, product, 7, 300, now - timedelta(days=1), True)
    invoice(client, E["sales"], warehouse, product, 50, 300, now, False)
    actual = inventory(client.list(E["movements"])).get((warehouse, product), Decimal(0))
    print("Expected stock: 93\nActual stock:", actual)
    if actual != Decimal(93):
        raise RuntimeError("Inventory reconciliation failed")
    print("TEST PASSED")


if __name__ == "__main__":
    main()
