# Direct offline .1CD receipt extraction

This is a second, **experimental** data access method for the local Retail Intelligence lab. It reads a separately copied 1C file database in binary read-only mode without OData, a running standalone server, network access, or a 1C client. It does not support the external SQL DBMS mode of 1C.

1C's internal database layout is configuration-specific. Third-party parser access is not an officially supported 1C integration path. Never use this script on a live database, or on a customer database without approval. Opening raw files does not enforce the 1C application roles; keep snapshots private and restrict access. Never commit database snapshots, dumps, real receipts, or credentials to this public repo. Prefer approved OData, a 1C export processor, or read-only reporting access for production.

## 1. Prepare a local copy

Stop the original standalone server (Ctrl+C in its terminal) and close all 1C sessions for the test infobase. Copy the file only while the database is closed and consistent:

```bash
cp "$HOME/Documents/RetailTest/1Cv8.1CD" "$HOME/Documents/RetailTest_copy.1CD"
ls -lh "$HOME/Documents/RetailTest_copy.1CD"
```

The script rejects the original conventional file name `1Cv8.1CD`, but this is only a guardrail: you must ensure the supplied path is actually a closed-database copy. The reader opens the copy with `rb`.

## 2. Install the optional parser

From `examples/1c` in the repository:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --no-user -r requirements-direct-db.txt
```

The experiment used `onec-dtools==0.5.0` with IPython/Python 3.12.10 on macOS. The PyPI package predates the current 1C platform. It is an archived, unofficial project with an alpha release; use only for lab testing.

If working inside an existing IPython session, install into that same interpreter:

```python
%pip install --no-user onec-dtools==0.5.0
from onec_dtools import DatabaseReader
```

On the test Mac, plain pip was associated with Python 3.13 while IPython ran a Python 3.12 pipx environment. Installing with that environment's pip and disabling user-site installation resolved both the import error and the "--user install" error. If the copy is missing, create it as above before running the reader.

## 3. Inspect the database

```bash
python read_receipts_from_1cd.py --inspect
```

Observed in the original local experiment:

```text
Database format: 8.3.8.0
Page size: 8192
Number of tables: 72
```

The storage format version is different from the installed platform version (8.3.27.2342). We verified that the parser could enumerate physical tables and decode records in the invoice headers and tabular product sections. The inspect option prints only the known business table schemas rather than dumping internal account/security tables.

## 4. Schema mapping from the observed raw rows

The sample payloads obtained via OData let us match the physical tables.

| Table | Observed purpose |
|---|---|
| `_DOCUMENT41` | SupplierInvoice headers |
| `_DOCUMENT41_VT43` | SupplierInvoice product lines |
| `_DOCUMENT55` | SalesInvoice headers |
| `_DOCUMENT55_VT57` | SalesInvoice product lines |
| `_REFERENCE34`, `_REFERENCE38`, `_REFERENCE39` | Catalog candidates (exact catalog mapping pending) |
| `_ACCUMRG49`, `_ACCUMRGT53` | Register candidates (inventory extraction pending) |

### Sales receipt fields

| Physical field | Business meaning |
|---|---|
| `_IDRREF` | Receipt reference |
| `_DATE_TIME` | 1C document date/time |
| `_NUMBER` | Document number |
| `_POSTED`, `_MARKED` | Posted and deletion-mark flags |
| `_FLD56RREF` | Warehouse reference |
| `_DOCUMENT55_IDRREF` | Parent reference in product lines |
| `_LINENO58` | Line number |
| `_FLD59RREF` | Product reference |
| `_FLD60`, `_FLD61`, `_FLD62` | Quantity, price, amount |

The internal reference byte-order conversion was verified against the two OData receipt IDs already captured. The reader joins the headers and product lines by canonical reference, sorts newest first, and only returns posted, non-deleted documents.

## 5. Retrieve receipts without OData

```bash
python read_receipts_from_1cd.py
python read_receipts_from_1cd.py --limit 25
python read_receipts_from_1cd.py --minutes 60
```

The default is the latest 10 posted sales. The minutes option selects all matching records by document Date, unless a limit is supplied. It does not start 1C, contact the HTTP server, or write to the file. Supply another separately named offline snapshot with `--db /path/to/snapshot.1CD`. The time-window option assumes the computer and 1C document dates use the same local time. It is snapshot data, not live change tracking; backdated/delayed records may not fall inside the selected window.

The original raw sales records contained these synthetic results:

| Receipt number | Date | Posted | Quantity | Amount |
|---|---|---|---:|---:|
| 000000001 | 2021-09-18 | Yes | 1 | 850 |
| 000000002 | 2021-09-18 | No | 99 | 86,130 |
| 000000003 | 2026-12-16 | Yes | 7 | 2,100 |
| 000000004 | 2026-12-17 | No | 50 | 15,000 |

The reconstructed reader should return receipt 000000003 with total 2100 and 000000001 with total 850, in that order. Both draft documents should be excluded. The reconstructed reader has been tested with mocked rows representing the observed data; it still needs to run against the actual copied database on the Mac.

The parser may decode fractional 1C numbers as floating-point values before the script converts them to Decimal, so financial precision cannot be guaranteed for arbitrary numeric values. Physical table/field mappings can change between configurations; this is not a generic 1C reader or a production connector.

## 6. Tests and references

```bash
python -m unittest discover -s tests -p 'test_direct_db.py' -v
```

Tests cover the observed reference conversion, filtering posted and non-deleted records, joining product rows, sorting and limiting receipts, time-window selection, and Decimal summation after parsing.

- [Unofficial parser repository](https://github.com/Infactum/onec_dtools)
- [PyPI release](https://pypi.org/project/onec-dtools/)
- [Official 1C information on physical database structure](https://1c-dn.com/library/data_structure_in_1c_enterprise_8/)
- [Official 1C guidance on consistent infobase backups](https://kb.1ci.com/1C_Enterprise_Platform/FAQ/Administration/Misc/Tips_on_infobase_backup/)
