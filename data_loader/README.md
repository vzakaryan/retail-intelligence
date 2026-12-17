# Operations Intelligence ingestion

Independent Python backend for local evaluation. Run from the repository root. No frontend dependencies or demo data connections.

## Reproduce the first slice

Use Python 3.12+ (tested on 3.13).

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --no-user -r data_loader/requirements.txt
python -m pytest -q data_loader
(cd examples/1c && python -m unittest discover -s tests)
cfg=data_loader/samples/files.yaml
python -m data_loader connect --config "$cfg"
python -m data_loader discover --config "$cfg"
python -m data_loader generate-mapping --config "$cfg"
python -m data_loader validate --config "$cfg"
python -m data_loader sync --config "$cfg" --full
python -m data_loader sync --config "$cfg" --full
python -m data_loader sync --config "$cfg" --incremental
python -m data_loader status --config "$cfg" --json
python -m data_loader reconcile --config "$cfg"
```

A clean loader.db gets one product, two warehouses, one receipt and one line. Replay reports five unchanged records. Incremental skips three unchanged files. Validation runs a sample in a rolled-back transaction and reports projected changes. Exit 1 means rejected rows or discrepancies. Exit 2 means command failure. Use --json for compact reports. Progress goes to stderr.

For RetailTest follow [the existing setup](../examples/1c/SETUP_GUIDE.md) through publication. Set ONEC_USERNAME and ONEC_PASSWORD through the environment if required. Repeat the commands with cfg=data_loader/samples/retailtest.yaml. Check the local URL and source timezone first. The loader requests metadata, orders pages by stable keys and fetches individual sales documents to obtain Products. It never posts documents. Real lab contents will differ. The automated parity test uses mocked HTTP.

## Architecture and layout

```mermaid
flowchart TD
  A[Files / 1C / reporting DB / outbox] --> B[connectors.py read adapters]
  B --> C[discovery.py metadata and sample profiles]
  C --> D[Human reviewed YAML]
  D --> E[mapping.py validated transformations]
  B --> E
  E --> F[engine.py validation and reconciliation]
  F --> G[(schema.py canonical SQL)]
  F --> H[(Validation and quarantine)]
  F --> I[(Runs, profiles and checkpoints)]
  G --> J[Future tenant scoped analytics]
  K[webhook.py] --> L[(Durable inbox)] --> B
```

The CLI lives in __main__.py. migrations.py maintains a forward revision ledger. balances.py checks signed stock changes. samples/ contains public synthetic fixtures and lab profiles. test_loader.py contains independent and end-to-end checks. Existing examples stay intact. The offline reader supplies reference decoding and row iteration. The OData adapter follows the example paging and GUID conventions with a separate GET-only client.

## Logical ER diagram

```mermaid
erDiagram
 TENANTS ||--o{ SOURCES : owns
 SOURCES ||--o{ PROFILES : versions
 SOURCES ||--o{ CHECKPOINTS : tracks
 SOURCES ||--o{ RUNS : executes
 RUNS ||--o{ VALIDATION : reports
 SOURCES ||--o{ INBOX : receives
 SOURCES ||--o{ STORES : publishes
 STORES o|--o{ WAREHOUSES : groups
 WAREHOUSES ||--o{ LOCATIONS : contains
 CATEGORIES o|--o{ PRODUCTS : classifies
 UNITS o|--o{ PRODUCTS : measures
 PRODUCTS ||--o{ BARCODES : identifies
 WAREHOUSES ||--o{ RECEIPTS : fulfills
 RECEIPTS ||--o{ RECEIPT_ITEMS : contains
 RECEIPTS ||--o{ RETURNS : reverses
 PRODUCTS ||--o{ RECEIPT_ITEMS : sold
 PRODUCTS ||--o{ BATCHES : expires
 BATCHES o|--o{ SNAPSHOTS : identifies
 PRODUCTS ||--o{ SNAPSHOTS : counted
 WAREHOUSES ||--o{ SNAPSHOTS : holds
 PRODUCTS ||--o{ MOVEMENTS : changes
 WAREHOUSES ||--o{ MOVEMENTS : records
 WAREHOUSES ||--o{ TRANSFERS : ships
 PRODUCTS ||--o{ WRITE_OFFS : lost
 PRODUCTS ||--o{ PRICES : priced
 PRODUCTS ||--o{ PROMOTIONS : discounted
 SUPPLIERS ||--o{ ORDERS : receives
 ORDERS ||--o{ ORDER_ITEMS : contains
 SUPPLIERS ||--o{ INVOICES : bills
 INVOICES ||--o{ INVOICE_ITEMS : contains
 SUPPLIERS ||--o{ LEAD_TIMES : estimates
 ORDERS ||--o{ DELIVERIES : fulfills
```

Every canonical key includes tenant, source and source-local id. Composite foreign keys keep references inside that namespace. uid is a deterministic digest. run identifies the most recent change. Timestamps are UTC ISO strings, business_date is a separate date. PostgreSQL stores NUMERIC(28,8), SQLite stores decimal strings read as Decimal. Avoid SQLite floating-point aggregates. Null means unavailable. Only aggregate active posted receipts, excluding deleted documents. Line identity uses receipt and array position. Supply deterministic ordering.

## Onboard a customer

1. Use a private directory outside Git. Obtain read-only access and approved field scope. Use a dedicated LOADER_DB SQLAlchemy URL per security boundary, e.g. PostgreSQL with psycopg installed. Keep reporting credentials separate in REPORTING_DB. Do not place secrets or signed URLs in profiles. Restrict access to logs, config history and database backups.
2. Copy a sample. Set approved false, unique tenant_id and source_id, timezone and interval in seconds. Start OData or SQL discovery with entities set to {}. For files list each relative entity path with mapping set to {}. Configure sheet, header (one-based), delimiter and encoding as needed. JSON expects an array. Inspect discover and save generate-mapping output beside the source profile. Review collisions, keys, missing data and field meanings. English and Russian guesses are candidates. Add Armenian entity substrings via terms. A future AI adviser may propose the same draft structure from redacted metadata outside the sync path.
3. Map master data before transactions in YAML order. Review schema.py definitions and required fields. A string selects a dotted path. Rule objects support path, constant, default, required, guid, decimal_comma, format (strptime), and values (explicit string lookup for enums, stores, currency and units). For example use `business_id: {path: Code, values: {"001": milk_global}}` on products and equivalent reviewed identifiers on stores. Join across sources only by tenant and reviewed business_id. Keep local master records for each source. Never equate local codes automatically.
4. Assign one owner for each transaction stream. Set owned false on replica entities, or partition with mutually exclusive equality filters. Changes require explicit cleanup of historical overlaps. Do not filter away unposted or deleted records when corrections matter. Include flags in mapping. Use separate stable profiles for distinct streams. Validate the reviewed mapping with approved true before scheduling sync. Profile hashes invalidate prior markers. Review drift before incrementing the quoted revision string.
5. Backfill with --full --start 2025-01-01 --end 2025-02-01 (exclusive end). Ranges apply to event_time, with simple date fields pushed to SQL and OData using source local time. Master data is still scanned. Limited windows never establish a complete checkpoint. Run an unrestricted baseline. Select a reliable local change timestamp using cursor and overlap seconds. Without one, incremental rescans. Files use SHA-256. Reconcile regularly against complete exports. A missing upstream row raises a discrepancy and requires review. No automatic hard deletion.
6. Schedule incremental CLI runs externally every 60–300 seconds for shelf monitoring or 3600–86400 for reporting as source capacity allows. Match interval to the objective. Alert on nonzero exits, never_synced, late and failed runs. Age measures last successful polling, not the ERP's internal replication lag. Quarantine entries in validation contain reason and record hash. retain_days defaults to zero. Positive values capture raw rows and clear expired payloads on later runs. Apply separate retention to inbox, profiles, backups and audit metadata.
7. For inventory use signed movements and dated warehouse/product snapshots. Enable balance_check only with complete, consistently timed, non-batch snapshots. Reconcile compares consecutive counts plus movements in (previous, current]. Negative quantities remain valid. Receipt arithmetic assumes exact quantity times unit price. Review discounts, rounding and returns before enabling a customer.

## Adapter contracts

Subclass Connector, implement discover(), rows(entity, since) yielding dictionaries and close(), add a validated source type and register the class. Keep credentials external, support bounded reads and stable ordering, and test retry, schema changes and replay. Add new migrations as forward steps and test against copies before deployment. New ERP integrations such as ՀԾ need verified schemas first.

- SQL uses SQLAlchemy reflection and SELECT on approved tables or views. Put complex joins and custom queries in DBA-managed views. Install psycopg for postgresql+psycopg or pyodbc and an ODBC driver for mssql+pyodbc. Require a SELECT-only login. For related line tables set items.table, parent (child FK), order and section. Indexed parent lookups use a second connection. Consistent reporting snapshots are recommended.
- Experimental offline access requires examples/1c/requirements-direct-db.txt and the [offline procedure](../examples/1c/DIRECT_DB_GUIDE.md). Use a separately named, closed, consistent copy only. The draft requires verified product and warehouse mappings before loading receipts. Only format 8.3.8.0 is allowed. The lab join rescans child rows per header and is unsuitable for large databases.
- For the optional receiver install uvicorn, set LOADER_CONFIG to the reviewed inbox YAML and RI_WEBHOOK_TOKEN through a secret manager. Run `uvicorn data_loader.webhook:create_app --factory` behind TLS and request limits. Use the existing event envelope and one bound source and event type per endpoint. Persist the outbox inside 1C and dispatch asynchronously after posting. Run sync on the inbox profile separately. Identical IDs replay safely, conflicting payloads return 409. Seed matching master records first. The sample shares the synthetic namespace for testing only. Exclude competing receipt owners. Send decimal values as strings.

## Readiness

This is a development pilot. Tests cover synthetic files, mock OData, SQLite, synthetic physical rows and an in-process webhook. Actual binary parsing, PostgreSQL, SQL Server and 1C outbound delivery require environment validation. No real customer integration is certified.

Streaming bounds client memory by page or document. A transaction spans the run with document savepoints. Invalid documents are quarantined while valid ones can commit. A failed entity retains its checkpoint. Fatal extraction errors roll back the run. SQLite serializes writers. PostgreSQL uses source advisory locks. Benchmark lock duration, upstream pagination stability, indexing and restart cost before large backfills. File drift detection samples top-level keys. Nested changes need validation. Discovery is heuristic and flat CSV/XLSX documents must be pre-sorted for grouping. Timestamp overlap cannot capture arbitrary backdated changes. Webhook ordering and competing corrections need source version policies. Secondary entities are starter tables without industry-specific validation. Add database role controls or row security before shared analytics access. Application scoping alone cannot isolate arbitrary SQL users.

## RetailTest inventory

The RetailTest profile reads the flat ProductsInWarehouses register via GET. The composite movement key combines recorder type, recorder GUID and line number. Active maps to posted. Receipt adds quantity and Expense subtracts it. Unknown directions fail validation. An unrestricted reconciliation compares exact decimal sums by warehouse and product against the separate 1C Balance() virtual table. Missing pairs in sparse results count as zero. Pairs absent on both sides are omitted. Delta is calculated minus source. These are register balances, not physical shelf counts.

```bash
cfg=data_loader/samples/retailtest.yaml
python -m data_loader sync --config "$cfg" --full
python -m data_loader reconcile --config "$cfg" --json
```

Use complete history with opening entries. Restricted dates skip current stock comparison. A repost that removes rows entirely will surface as extra local records during reconciliation and requires review. The requests do not share a transactional snapshot. Recheck discrepancies during a quiet period. Live RetailTest movement ingestion and balance comparison were exercised locally. Automated tests remain synthetic.

## RetailTest purchases

The same full sync and unrestricted reconcile commands also import Document_SupplierInvoice and its Products section. The published RetailTest headers have no supplier key. Supplier remains null. The invoice number and DataVersion are retained. Totals are calculated from line amounts after checking quantity times price. No currency is inferred.

The purchase_recorder setting selects the movement recorder type. Reconciliation groups posted, undeleted invoice lines and active incoming Receipt movements by invoice GUID, warehouse and product within the configured tenant and source. Missing groups on either side and unequal quantities fail reconciliation. The movement register supplies quantities only. The amount is a sum of invoice lines, not an independent valuation. This assumes invoices and inventory receipts share a recorder and unit of measure. For a separate goods receipt workflow, configure a verified document linkage before enabling this check.

## RetailTest sales reconciliation

Run the unrestricted reconcile command above. The sales report compares posted, undeleted receipt lines with active Expense movements of the configured sales_recorder type. It groups both sides by receipt GUID, warehouse and product, combining repeated lines. Signed ledger quantities are negated to compare with units sold. Unposted receipts stay available for audit and are excluded from sales quantities and amounts. Active issues against excluded receipts are reported as unmatched. The amount comes from sales lines. Inventory movements verify units only.

## Scheduled collection

Run one long-lived process per approved source profile from the repository root. Use the same absolute LOADER_DB URL for status, reconciliation and scheduling. Keep separate credentials per process.

```bash
python -m data_loader schedule --config data_loader/samples/retailtest.yaml --seconds 60
```

The first poll starts immediately. Omit --seconds to use source.interval in seconds (default 300). For a bounded test add --cycles 3. An override only changes polling cadence. The status freshness threshold still uses source.interval. Stop with Ctrl+C or SIGTERM. For continuous operation supervise this command with launchd or systemd and restart after profile edits. Do not spawn the continuous command repeatedly from cron. For minute-based cron use a single sync --incremental invocation instead.

Polls run serially. Missed deadlines are skipped. Each attempt emits a JSON report. A failed attempt retries on the next scheduled tick. Monitor errors, failed counts and missed_ticks. Run unrestricted reconcile separately to detect source deletions. RetailTest reads the entire configured feed each cycle because it lacks a configured modification cursor. Measure source load before reducing intervals.

### Different supermarket schemas

A second retailer could supply a semicolon-delimited goods.csv with Title and SKU columns. Its private YAML could contain

```yaml
approved: false
source: {type: file, tenant_id: another, source_id: branch, interval: 15}
entities:
  products:
    entity: goods.csv
    delimiter: ";"
    mapping: {id: SKU, name: Title}
```

Review mappings and set approved true before scheduling. For SQL, entity names a table or approved reporting view. The destination products schema stays the same. Profiles support compatible SQL partitions and lookup joins. See [onboarding](ONBOARDING.md). New business entities need schema, migration and validation work. New protocols need adapters.

## Local Customer Integration Management UI

With the virtual environment and requirements above, run from the repository root

```bash
python -m data_loader.manager
```

Open [the local console](http://127.0.0.1:8765). North Market, Market Foods and Express Grocer are synthetic read-only database sources. Choose a source, discover its tables, map destination fields, click a transformation button to adjust its rule, and save the draft. Advanced lookup and filter fields take JSON. Run preview to check up to 20 transformed rows per entity. The review runs a full import, replay and reconciliation in a temporary database. Check the totals before approving a schedule. Schedule intervals are in seconds. Pause before editing.

A single process hosts the UI and workers. Enabled jobs resume at server startup. Stop jobs in the UI before shutting down if you do not want them to resume. State and per-source canonical SQLite databases live in data_loader/private/console by default. Set INTEGRATION_HOME to a protected directory outside the repository to change it. Keep this single-user service on loopback. It has no user accounts or remote access controls.

For additional SQL sources an administrator can set a separate RI_REPORT_NAME environment variable per approved read-only SQLAlchemy URL before starting the server. Use uppercase letters, digits and underscores for NAME. Never reuse a name for a different tenant. The credentials stay on the server. The console currently manages SQL integrations. Other adapters remain available through the CLI. The public demo does not call this service.
