"""Discover 1C entities, read actual demo records and reconcile movements."""
import argparse
import json
import xml.etree.ElementTree as ET
from collections import defaultdict
from decimal import Decimal
from one_c_client import OneCClient, DEMO_ENTITIES


def inventory(movement_sets):
    balances = defaultdict(Decimal)
    for doc in movement_sets:
        for row in doc.get("RecordSet", []):
            if not row["Active"]:
                continue
            key = row["Warehouse_Key"], row["Product_Key"]
            quantity = Decimal(str(row["Quantity"]))
            if row["RecordType"] == "Receipt":
                balances[key] += quantity
            elif row["RecordType"] == "Expense":
                balances[key] -= quantity
            else:
                raise ValueError(f"Unknown record type: {row['RecordType']}")
    return dict(balances)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample", type=int, default=3)
    args = parser.parse_args()
    client = OneCClient.from_env()
    root = ET.fromstring(client.metadata())
    entities = sorted(e.attrib["Name"] for e in root.iter() if e.tag.endswith("}EntitySet"))
    print("Available entities:", entities)

    tables = {name: list(client.list(entity)) for name, entity in DEMO_ENTITIES.items()}
    for name, rows in tables.items():
        print(f"\n--- {name}: {len(rows)} ---")
        print(json.dumps(rows[:args.sample], ensure_ascii=False, indent=2))
    products = {p["Ref_Key"]: p["Description"] for p in tables["products"]}
    warehouses = {w["Ref_Key"]: w["Description"] for w in tables["warehouses"]}
    print("\nBalances calculated from returned movements:")
    for (warehouse, product), balance in inventory(tables["movements"]).items():
        print(warehouses.get(warehouse, warehouse), products.get(product, product), balance)
    print("Posted sales invoices:", sum(bool(d["Posted"]) and not d["DeletionMark"] for d in tables["sales"]))


if __name__ == "__main__":
    main()
