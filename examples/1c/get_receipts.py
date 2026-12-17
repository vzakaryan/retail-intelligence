"""Read posted demo sales or poll for newly visible receipts."""
import argparse
import json
import time
from decimal import Decimal
from one_c_client import OneCClient, DEMO_ENTITIES as E


def receipt_rows(client):
    products = {p["Ref_Key"]: p["Description"] for p in client.list(E["products"])}
    warehouses = {w["Ref_Key"]: w["Description"] for w in client.list(E["warehouses"])}
    # Demo only: whole-document scan. Real POS configurations use their own receipt entity.
    for sale in client.list(E["sales"], order_by="Date,Ref_Key"):
        if not sale["Posted"] or sale["DeletionMark"]:
            continue
        items = [
            {"product_id": row["Product_Key"],
             "product": products.get(row["Product_Key"], row["Product_Key"]),
             "quantity": str(row["Quantity"]),
             "unit_price": str(row["Price"]),
             "amount": str(row["Amount"])}
            for row in sale["Products"]
        ]
        yield {
            "receipt_id": sale["Ref_Key"], "number": sale["Number"],
            "version": sale["DataVersion"], "date": sale["Date"],
            "warehouse_id": sale["Warehouse_Key"],
            "warehouse": warehouses.get(sale["Warehouse_Key"], sale["Warehouse_Key"]),
            "items": items,
            "total": str(sum((Decimal(r["amount"]) for r in items), Decimal(0))),
        }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--watch", action="store_true", help="Baseline existing receipts; print new or changed receipts")
    cli.add_argument("--interval", type=float, default=5)
    args = cli.parse_args()
    if args.interval <= 0:
        cli.error("--interval must be positive")
    client = OneCClient.from_env()
    if not args.watch:
        for receipt in receipt_rows(client):
            print(json.dumps(receipt, ensure_ascii=False, indent=2))
        return
    baseline = {r["receipt_id"]: r["version"] for r in receipt_rows(client)}
    print(f"Watching 1C; baseline {len(baseline)} posted receipts. Post a new sale now.", flush=True)
    try:
        while True:
            time.sleep(args.interval)
            current = {}
            for r in receipt_rows(client):
                current[r["receipt_id"]] = r["version"]
                if baseline.get(r["receipt_id"]) != r["version"]:
                    print(json.dumps({"type": "sale.upsert", **r}, ensure_ascii=False, indent=2), flush=True)
            for receipt_id in baseline.keys() - current.keys():
                print(json.dumps({"type": "sale.no_longer_visible", "receipt_id": receipt_id}), flush=True)
            baseline = current
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
