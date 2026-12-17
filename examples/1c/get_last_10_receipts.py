"""Get the newest posted sales invoices (10 by default)."""
import argparse
from one_c_client import OneCClient
from receipt_queries import get_latest_receipts, print_receipts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=10)
    parser.add_argument("--scan", action="store_true",
                        help="Scan all posted demo invoices to verify newest ordering")
    args = parser.parse_args()
    if args.limit < 1:
        parser.error("--limit must be positive")
    receipts = get_latest_receipts(OneCClient.from_env(), args.limit, scan=args.scan)
    print_receipts(receipts)


if __name__ == "__main__":
    main()
