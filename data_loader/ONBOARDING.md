# Onboard a supermarket

Start with a consistent reporting snapshot and a read-only account. Use one private YAML file per tenant and source. Store connection URLs in REPORTING_DB and LOADER_DB separately. Source SQL in the sample folders creates synthetic fixtures only. Never execute it on an ERP.

## Reproduce the three-profile demonstration

From the repository root with the backend environment activated, run

```bash
python -m pytest data_loader/test_onboarding.py -q
```

The contract test creates fresh SQLite sources, opens them read-only and runs the same code for every profile. It compares expected product identities, labels, posted status, UTC timestamps, exact line quantities, prices, amounts and signed movement references. All sources reuse the same local IDs to exercise isolation in one destination. It checks replay and incremental writes, sales reconciliation, draft round trips and source bytes.

| Example | Source layout | YAML solution |
|---|---|---|
| [North](samples/customers/normalized/profile.yaml) | Six tables, item labels separated, normalized ticket lines, integer cents | Lookup, parent join, decimal scaling and multiplication |
| [Market](samples/customers/ledger/profile.yaml) | Five tables, unordered journal rows, local dates, comma decimals and two issue partitions | Ordering, grouping, header consistency, value maps and union |
| [Express](samples/customers/documents/profile.yaml) | One events table with four record types and JSON bodies | Filters, JSON decoding, fallback labels and nested cart paths |

All three represent two products, one warehouse, two posted receipts, three lines and three issues. Four units sold for 8.00 match four units issued. The demo covers structural differences using SQLite. A different driver still needs its own integration test.

## Review a new profile

1. Copy a sample into data_loader/private/ and choose stable tenant_id and source_id. Leave approved false or omitted. For a new SQL schema start with entities set to {}. Restrict discovery to authorized reporting data.
2. Run discover and generate-mapping. Save the draft separately. Review candidate meanings, ignored tables, posting rules, units, time zones, business keys and source ownership. Order master data before dependent documents. Set minimum_rows by canonical table, including line tables. Default is one for each owned target. Set zero explicitly for a legitimately empty table.
3. Run onboard on the completed draft. It reads the entire source three times on success, using a disposable local SQLite destination. Allow enough disk space and use a quiet source. A changed feed can fail the stable replay check. No operational destination is opened. The report includes fingerprints, counts and validation errors. A failed step stops the review. Only configure sales_recorder or purchase_recorder when the register uses matching document IDs and compatible units.
4. Compare the results against independent source totals. After human review set approved true in the private profile. Run the full sync and reconciliation, then start the scheduler. A successful review never grants approval automatically. Re-run review after mapping or schema changes.

```bash
cfg=data_loader/private/customer.yaml
python -m data_loader discover --config "$cfg"
python -m data_loader generate-mapping --config "$cfg" > data_loader/private/draft.yaml
# Complete the mapping in customer.yaml before running this check.
python -m data_loader onboard --config "$cfg" --json
# After explicit review and approval
python -m data_loader sync --full --config "$cfg"
python -m data_loader reconcile --config "$cfg"
python -m data_loader schedule --config "$cfg"
```

## Transformation rules and boundaries

- SQL lookups are left equality joins on base columns. Use unique remote keys and explicit output aliases. Check for duplicate keys before onboarding. Union streams additional compatible tables under the same mapping. IDs must be unique across partitions.
- Group flat lines by a contiguous key. Start order with group_by fields followed by a deterministic line key. List all shared header fields under consistent. Files must arrive sorted. Groups cannot use filtered partial rows, union, child tables or incremental cursors. A single document must fit in memory.
- json_fields decodes top-level JSON columns. Use dotted paths for nested objects and items.section for arrays. Malformed JSON and conflicting headers abort the run. Simple invalid mapped values follow normal quarantine handling.
- Rules resolve path, fallback paths and default. Use values for explicit code maps and text for case conversion. Numeric operations apply factor, multiply_by and subtract in order, then optional direction sign. Quote decimal factors in YAML. No Python or raw SQL is evaluated.
- Use approved reporting views for more complex relational logic. New protocols and unsupported business concepts require engineering. The demo tests replay without change cursors and does not establish efficient source-side change tracking.
