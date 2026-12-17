"""Get posted sales invoices whose document Date is in the last X minutes."""
import argparse
from zoneinfo import ZoneInfoNotFoundError

from one_c_client import OneCClient
from receipt_queries import get_recent_receipts, print_receipts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--minutes", type=int, default=10, help="Lookback in minutes")
    parser.add_argument("--timezone", help="1C document time zone, e.g. Asia/Yerevan (default: computer local time)")
    parser.add_argument("--page-size", type=int, default=500)
    args = parser.parse_args()
    if args.minutes < 1 or args.page_size < 1:
        parser.error("--minutes and --page-size must be positive")
    try:
        (start, end), receipts = get_recent_receipts(
            OneCClient.from_env(), args.minutes, timezone=args.timezone, page_size=args.page_size)
    except ZoneInfoNotFoundError:
        parser.error("Unknown IANA time zone; check --timezone and your system tzdata")
    except OverflowError:
        parser.error("Lookback is too large")
    print(f"1C document date window: {start.isoformat()} through {end.isoformat()}")
    print_receipts(receipts)


if __name__ == "__main__":
    main()
