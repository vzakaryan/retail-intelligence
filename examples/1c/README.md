# 1C integration lab (Python + 1C:Enterprise)

Standalone examples for **Retail Intelligence**. They are not connected to or bundled with the public React demo. The schema matches the local training/demo infobase used with 1C:Enterprise 8.3.27.2342 on macOS, not a universal 1C retail configuration. The scripts use synthetic data only.

**Full walkthrough:** [SETUP_GUIDE.md](SETUP_GUIDE.md) documents the exact macOS installation, server setup, infobase, external data processor/managed form, OData exposure, receipt retrieval, test writes, webhook setup and troubleshooting from the original experiment.

**Alternative without OData:** [DIRECT_DB_GUIDE.md](DIRECT_DB_GUIDE.md) documents our successful offline raw `.1CD` table read and the experimental reconstructed receipt reader. It uses an optional third-party parser and a separately copied test database only.

## 1. Prepare 1C

Prerequisites: a licensed developer/test installation with the standalone server, a demo infobase containing the entities below, and Python 3.10+.

In the local test infobase, publish the standard OData interface. If metadata returns no entities, run the external processor described in [bsl/enable_odata.bsl](bsl/enable_odata.bsl). It **replaces** the exposed object list; never run it on a customer database without reviewing existing publications and access rights.

On the Mac test machine, with the infobase path and installed version adjusted as needed:

```bash
printf 'http:\n  - base: /retail_test\n    odata:\n      publish: true\n' > ~/1c-server.yaml
/opt/1cv8/8.3.27.2342/ibsrv \
  --database-path="$HOME/Documents/RetailTest" \
  --data="$HOME/1c-server-data" --config="$HOME/1c-server.yaml" \
  --http-address=localhost --http-port=8080 --enable-http-gate
```

Leave that terminal running. In another terminal:

```bash
curl -i 'http://localhost:8080/retail_test/odata/standard.odata/$metadata'
cd examples/1c
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export ONEC_URL='http://localhost:8080/retail_test/odata/standard.odata'
# If required, configure ONEC_USERNAME and ONEC_PASSWORD locally.
```

Use only loopback for the demo; use TLS and a dedicated read-only account for customer reads. Never publish an unauthenticated source or commit real credentials/data.

## 2. Pull data and receive receipts by polling

```bash
python pull_data.py
python get_receipts.py
python get_receipts.py --watch --interval 5
```

The watch command takes a baseline of posted sales and prints newly visible or changed receipts (and IDs that are no longer visible). Post a SalesInvoice in 1C while it runs. It is an in-memory polling demo, not a durable production CDC mechanism. A disappeared document is not automatically a confirmed cancellation. Full rescan, offset pagination, and data-version comparison are not suitable for large or actively changing datasets without reconciliation, consistent reads and persistent checkpoints.

| Entity | Purpose |
|---|---|
| Catalog_Products | SKU master |
| Catalog_Manufacturers | Manufacturers |
| Catalog_Warehouses | Stock locations |
| Document_SalesInvoice / _Products | Posted sales, items, quantity, price, amount |
| Document_SupplierInvoice / _Products | Goods receipts, quantities, cost |
| AccumulationRegister_ProductsInWarehouses | Active receipts/expenses by SKU and warehouse |

Posted sales only; an unposted draft does not impact inventory. Stock in the demo is calculated by summing active receipt/expense movements. Real retail configurations can use different entities (including POS receipts, returns, transfers and write-offs), stock balance functions and batch/expiry registers. Discover actual entity names through metadata. Shelf quantity and expiry are not present in this demo schema.

### Query the latest receipts and recent time windows

```bash
python get_last_10_receipts.py                # Newest 10 posted sales
python get_last_10_receipts.py --limit 25      # Newest N posted sales
python get_receipts_last_minutes.py --minutes 5
python get_receipts_last_minutes.py --minutes 30 --timezone Asia/Yerevan
```

These scripts use server-side OData filters and fetch detail rows by GUID. The time filter uses the 1C business document Date rather than actual posting or synchronization time. New query scripts were tested with mocks; run them against your test infobase to verify server behavior. See [the detailed guide and live screenshot](SETUP_GUIDE.md#84-retrieve-only-the-latest-receipts-or-receipts-from-the-last-x-minutes).

## 3. Push synthetic data to 1C

```bash
python push_test_transactions.py          # dry-run
python push_test_transactions.py --execute
```

**Only** use with the local RetailTest infobase. The script creates a uniquely named test product and warehouse, posts a supplier invoice of 100 units, posts a sale of 7 units, creates an unposted draft for 50, then verifies stock is 93. It uses an existing active manufacturer. Records persist in the demo database; restore a backup if you need a clean test environment. Do not retry uncertain POST operations automatically. No production write-back is proposed.

Expected ending:

```text
Expected stock: 93
Actual stock: 93
TEST PASSED
```

## 4. Receive pushed events from 1C (webhook)

Run in terminal A, from this directory:

```bash
source .venv/bin/activate
export RI_WEBHOOK_TOKEN='local-demo-token'
uvicorn webhook_receiver:app --host 127.0.0.1 --port 8000
```

In terminal B, first test the receiver alone:

```bash
source .venv/bin/activate
export RI_WEBHOOK_TOKEN='local-demo-token'
python test_webhook.py
python show_inbox.py
```

Expected: one accepted event, one duplicate, then `WEBHOOK TEST PASSED`. The receiver stores each event in a local SQLite inbox before acknowledging it; the `(source_id, event_id)` unique key prevents duplicate delivery and rejects conflicting reuse. The test sender is synthetic, not a 1C-generated sale.

To test actual 1C push:

1. In Designer/Configurator of the **local test infobase**, add a server common module (e.g. RIWebhookDemo) and paste [bsl/webhook_demo.bsl](bsl/webhook_demo.bsl). Replace the placeholder token with the same local demo token.
2. Add an event subscription with source `DocumentObject.SalesInvoice`, event **Posting**, and handler `RIWebhookDemo.SendSaleOnPosting`.
3. Apply configuration changes to the database. Restart the test server if required. Keep the Python receiver running.
4. Post a test SalesInvoice (or run the synthetic OData transaction script). Run `python show_inbox.py` to inspect the receipt payload.
5. Remove the demo subscription afterwards.

The BSL handler is a configuration-specific example that must be compiled and checked in 1C Designer. It runs during posting, **not after confirmed commit**, and sends `sale.posting_demo` rather than claiming the sale committed; a later rollback can invalidate it. It is a one-off transport proof, not a production implementation.

### Recommended production architecture

```text
1C posting / unposting / correction
  -> transactional outbox in 1C (same transaction as source change)
  -> scheduled dispatcher reads committed events
  -> HTTPS webhook (retry with stable event ID)
  -> Retail Intelligence durable inbox
  -> queue / normalized sales model / inventory analytics
```

- Add an outbox information register via an approved 1C configuration/extension. Store a stable UUID, source ID, document ID, revision, event type, UTC timestamp, JSON payload, attempt count and delivery status. Write its event in the same database transaction as the originating business change; do not make network calls during posting in production.
- Schedule a bounded dispatcher; send only committed rows, mark delivered only after HTTP success, retry transient failures with backoff/jitter and escalate permanent failures. Preserve the exact event ID/payload across retry. Use version-aware consumers, including cancellation, return and correction events.
- Scope credentials and source IDs per client; use HTTPS, secure secret storage, access controls and monitoring. Customer data does not belong in this public repo. POS devices may sync to the central 1C infobase with a delay.
- Initial history + periodic balance and receipt reconciliation through a read-side connector are still needed even with push. Use real schema mapping and durable cursors before deploying.

## 5. Direct offline database receipt query (experimental)

After stopping 1C and copying the database to `~/Documents/RetailTest_copy.1CD`, install the optional dependency and run:

```bash
python -m pip install --no-user -r requirements-direct-db.txt
python read_receipts_from_1cd.py --inspect
python read_receipts_from_1cd.py
python read_receipts_from_1cd.py --minutes 60
```

See [DIRECT_DB_GUIDE.md](DIRECT_DB_GUIDE.md) for the verified database/table layout, exact field mappings, troubleshooting, and limitations. Never read a live or customer database with the lab parser.

## 6. Automated local tests

```bash
python -m unittest discover -s tests -v
```

Tests cover the latest receipt limit, time-window filters, ordering, pagination, receipt extraction (posted only), 100 − 7 = 93 movement reconciliation, pagination, URL/write guards and webhook authentication/idempotency. These are local Python checks using mocks and a temporary database, not a live 1C integration run. Test the OData and BSL scripts against the actual development infobase before relying on them.

## References

- [1C platform: standard OData interface](https://1c-dn.com/library/tutorials/1c_enterprise_administrator_guide_file_mode_8_3_27/)
- [1C skills hub: integration with other applications](https://skillshub.1c-dn.com/courses/course-v1%3A1C%2BSSL%2B2025/courseware/8fcbacda9d094d99ba1ec55595d5b2f1/d1bf261fb9c645f0bb3b6877e6ced982/4)
