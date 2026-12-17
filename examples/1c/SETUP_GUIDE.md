# 1C sandbox: complete setup and connection walkthrough

This is the reproducibility guide for the Retail Intelligence development experiment on macOS. It describes what we observed, the exact commands that worked, and how to reproduce the setup. It also explains optional next steps that have not yet been verified against the physical 1C installation.

- Platform used: 1C:Enterprise **8.3.27.2342** (64-bit x86 build, according to the server startup log).
- Infobase: local file-mode **RetailTest**, with an English-language demonstration configuration.
- API: standard OData v3, served by the built-in standalone web server (`ibsrv`).
- Local HTTP port: **8080**; Python webhook test port: **8000**.
- Date of the original experiment: 17 December 2026.
- Scope: synthetic development data only. These examples do not modify the public Retail Intelligence React application or implement production write-back.

The original test infobase binary, original installer and configuration/template archive are **not** included in this repository. The exact source of the sample configuration was not recorded. The schema below was verified in Designer and in the API responses; use a compatible demonstration database or reconstruct it before running the scripts. Menu labels can vary by platform build and interface language.

## Contents

1. [Understand the pieces](#1-understand-the-pieces)
2. [Install and license the platform](#2-install-the-suitable-1c-platform-and-activate-a-development-license)
3. [Create or add the infobase](#3-create-or-add-the-retailtest-infobase)
4. [Fix the web server error](#4-fix-the-web-servers-not-found-message)
5. [Configure and start the server](#5-configure-and-start-the-standalone-server)
6. [Create the external processor and managed form](#6-create-the-external-data-processor-and-managed-form)
7. [Verify the OData entities](#7-verify-all-nine-odata-entities)
8. [Connect Python and read data](#8-connect-python-and-inspect-real-data)
9. [Push a synthetic purchase and sale](#9-push-a-synthetic-purchase-and-sale-through-python)
10. [Optional webhook](#10-optional-1c-actively-pushes-receipts-to-retail-intelligence)
11. [Troubleshooting](#11-troubleshooting-checklist)
12. [Verification status](#12-verification-status)
13. [Official platform references](#13-official-platform-references)

**Additional experiment (without OData):** [DIRECT_DB_GUIDE.md](DIRECT_DB_GUIDE.md) records the observed offline binary database read, physical document table mappings, and reconstructed receipt example.

## 1. Understand the pieces

| Component | What it is |
|---|---|
| 1C:Enterprise platform | Runtime, Designer and supporting components for 1C applications. Installing it alone does not install a supermarket business application. |
| Configuration | Business object definitions, forms, rules and posting logic; determines what information 1C stores and how it processes it. |
| Infobase (информационная база) | A particular database containing the configuration and its data. In file mode the database file is `1Cv8.1CD`. |
| Designer / Configurator (Конфигуратор) | Developer/admin environment for viewing and changing metadata, forms, modules and database structure. |
| 1C:Enterprise mode (Предприятие) | Runtime environment to create documents, post transactions and run external data processors. |
| Standalone server (`ibsrv`) | Serves a chosen infobase and exposes supported HTTP interfaces through its own web server. |
| Standard OData interface | HTTP API through which external applications can read permitted metadata and data and perform supported writes. |
| Python | Retail Intelligence's prototype integration client and optional webhook receiver. |

```text
Local RetailTest folder
  1Cv8.1CD  <-  1C:Enterprise runtime / Designer
      |
      |  standalone server owns the file while running
      v
  ibsrv + YAML publication settings
      |
      |  OData v3, HTTP on localhost:8080
      v
  Python connector (read / synthetic test writes)
      |
      v
  Retail Intelligence data ingestion (future production integration)
```

The standalone server replaces the need to configure Apache/IIS in this particular local setup; a customer might use a different deployment architecture. There is no need to install PostgreSQL, SQL Server or a server cluster for the file-mode lab.

## 2. Install the suitable 1C platform and activate a development license

1. Open the official [1C Community License page](https://1c-dn.com/1c_enterprise/get_community_license/) and [licensing/download FAQ](https://1c-dn.com/1c_enterprise/frequently_asked_questions/).
2. Register or sign in using a developer account, finish the required verification, and obtain a developer/community license or another appropriate test license.
3. From the platform distribution download area linked in the official FAQ, select the **full 1C:Enterprise platform 8.3 client for OS X/macOS**, not the **thin client for OS X**. The list we worked with called it “1C:Enterprise platform 8.3 Client for OS X”. Use a release compatible with your computer and test configuration. The working installation was 8.3.27.2342; distribution labels and file sizes vary by release.
4. Install the macOS package, including the components needed for Designer and the standalone server if available in the installer. Do not download the Windows server package for a Mac.
5. Launch 1C and activate the appropriate license in the license acquisition dialog. If necessary use Designer's **Get License** action, or the standard license acquisition processor from Enterprise mode, as described in the FAQ. A download by itself is not a license.
6. Verify the server binary is installed before attempting publication.

```bash
find /Applications /opt /usr/local -type f -name ibsrv 2>/dev/null
```

The first search with the training installation returned nothing. After installing the suitable platform, the working binary was:

```text
/opt/1cv8/8.3.27.2342/ibsrv
```

Check it:

```bash
ls -l /opt/1cv8/8.3.27.2342/ibsrv
file /opt/1cv8/8.3.27.2342/ibsrv
/opt/1cv8/8.3.27.2342/ibsrv --help
```

The `ibsrv_*.res` files found beside it are language resources, not separate server executables. Substitute your actual version in later commands. If there is no executable, verify the installed platform/components or consult the distributor; do not assume that every client/training package supplies server components.

The developer/community license is for development and debugging. It is not permission to run live supermarket accounting or checkout. Customer licensing and deployment must be arranged separately.

## 3. Create or add the RetailTest infobase

### 3.1 Create an empty local infobase, if starting from scratch

1. Open the 1C startup/launcher window (the list of infobases).
2. Choose **Add** → the option to create an infobase.
3. If you have an installed compatible demonstration template, select that template. Otherwise choose the option to create an infobase without a configuration.
4. Name it `RetailTest`.
5. Select the file/local-computer location type.
6. Set its directory to your home directory's `Documents/RetailTest`. Use the actual absolute path in the GUI, not a literal shell variable.
7. Finish configuration and select the infobase in the launcher.

Alternatively, if the database already exists, choose the option to add an existing infobase and point at its directory. This registers it in the launcher instead of creating a new database.

```bash
ls -lh "$HOME/Documents/RetailTest/1Cv8.1CD"
```

In the actual experiment we found both a training application's internal cache copy and a separate file in `Documents/RetailTest`. We published the latter. Avoid using an internal cache path: it is not the intended persistent test database.

### 3.2 Load the compatible demo configuration and sample data

An empty screen with a title such as “Configuration” is not a connection error. The newly created infobase may have no business configuration yet.

If you have a compatible demo archive:

- A `.dt` file is an infobase dump. In Designer, use **Administration → Load infobase** and select the approved demo dump. **This overwrites the destination infobase**; use a newly created test database or take a backup first.
- A `.cf` file supplies a configuration, not the original business data. In Designer, open the configuration and use the configuration load-from-file command; then apply the configuration to the database. Seed test data using Enterprise mode.
- An existing file-mode test database may instead be registered from its directory. Do not copy a live or locked database file.

Use legally obtained training/demo content only. For subsequent backups, stop the server and close 1C sessions; use Designer's infobase dump function, or back up a confirmed closed file-mode database. Keep dumps outside the public GitHub repo.

### 3.3 Verify that the configuration matches the experiment

1. Select `RetailTest` in the launcher.
2. Open **Designer** rather than Enterprise mode.
3. If the tree is closed, use **Configuration → Open configuration**.
4. Expand **Catalogs**, **Documents**, and **Accumulation registers**. These are the objects seen in our working configuration:

```text
Configuration
  Catalogs
    Products
    Manufacturers
    Warehouses
  Documents
    SupplierInvoice
    SalesInvoice
  Accumulation registers
    ProductsInWarehouses
```

The minimum compatible model is:

| Object | Relevant attributes / tabular sections |
|---|---|
| Manufacturers | Standard Code, Description, Ref |
| Products | Standard fields plus `Manufacturer` (CatalogRef.Manufacturers) |
| Warehouses | Standard Code, Description, Ref |
| SupplierInvoice | Standard Date, Number, Posted, Ref; `Warehouse` = CatalogRef.Warehouses; `Products` tabular section |
| SalesInvoice | Same relevant header fields and `Products` tabular section |
| Both Products sections | `Product` = CatalogRef.Products, numeric `Quantity`, `Price`, `Amount`; standard row number |
| ProductsInWarehouses | Balance-type accumulation register; `Warehouse` and `Product` dimensions (catalog references); numeric `Quantity` resource; both invoices act as recorders |

If starting from a blank configuration, create those metadata objects, configure document posting and register recorders, add access to the catalogs/documents in the command interface, and apply database changes. For a supplier invoice, posting must create an active receipt movement for each line at the document warehouse. SalesInvoice posting must create an active expense movement for each line. Reposting/unposting must maintain the movements correctly rather than appending another set. Create at least one active manufacturer, products and a warehouse through Enterprise mode. This is the minimum schema/behavior specification, not a tested full recreation of the original configuration. See [1C developer guide on registers](https://1c-dn.com/library/tutorials/practical_developer_guide_creating_register_records_of_document/) for the platform concepts.

For a manually reconstructed test configuration, Designer also provides a register-record wizard: in each invoice's object editor, open its posting settings, select the ProductsInWarehouses register, and generate the posting handler. Map Warehouse to the header's Warehouse, Product to the current Products row's Product, Quantity to the current row's Quantity, and Period to the document Date. Use Receipt for SupplierInvoice and Expense for SalesInvoice. Check the generated code and apply the configuration. Before running Python writes, enter and post one synthetic receipt and sale in Enterprise mode, then unpost one and confirm the corresponding movement is removed. This reconstruction path is supplementary and was not the observed original setup.

Our initial sample data included `Product_1`, `Product_2`, `Product_3`, two manufacturers, and two warehouses. The exact sample contents are not required to use the synthetic write test, but an active manufacturer and functional posting logic are.

## 4. Fix the “Web servers not found!” message

We first tried the regular web-client publication dialog in Designer. It displayed:

```text
Web client publication
Web servers not found!
```

That dialog looks for conventional supported web servers. Instead of trying to install a separate web server, we used `ibsrv`, which includes its own HTTP server and serves this local file-mode infobase. This changes the publication approach, not the database schema.

Before starting `ibsrv`, close Designer and all local file-mode Enterprise sessions for RetailTest. The standalone server keeps the database open; opening it directly in Designer while the server is running may produce a database lock.

## 5. Configure and start the standalone server

### 5.1 Create the YAML publication file

In macOS Terminal, write the file with ASCII spaces for indentation:

```bash
printf 'http:\n  - base: /retail_test\n    odata:\n      publish: true\n' > "$HOME/1c-server.yaml"
cat "$HOME/1c-server.yaml"
```

It must display:

```yaml
http:
  - base: /retail_test
    odata:
      publish: true
```

If copying formatted text creates non-breaking spaces, YAML parsing may fail. The command above writes ordinary spaces. Our earlier working version used equivalent explicit ASCII space escapes (`\040`).

### 5.2 Start the server

```bash
/opt/1cv8/8.3.27.2342/ibsrv \
  --database-path="$HOME/Documents/RetailTest" \
  --data="$HOME/1c-server-data" \
  --config="$HOME/1c-server.yaml" \
  --http-address=localhost \
  --http-port=8080 \
  --enable-http-gate
```

| Argument | Purpose |
|---|---|
| `--database-path` | Directory containing the actual `1Cv8.1CD`; pass the directory, not the filename. |
| `--data` | Standalone server's working data directory, separate from the infobase. |
| `--config` | YAML settings for the publication. |
| `--http-address=localhost` | Bind local testing HTTP traffic to loopback. Do not expose the demo externally. |
| `--http-port=8080` | Port used by the OData endpoint. |
| `--enable-http-gate` | Enable the HTTP access gate. |

Observed startup output:

```text
1C:Enterprise 8.3 (x86-64) (8.3.27.2342) Stand-alone Server started. Ctrl+C to exit.
1C:Enterprise 8.3 (x86-64) (8.3.27.2342) Stand-alone Server ready.
```

Leave this terminal open. Press Ctrl+C to stop it when you need to edit the infobase in Designer; then repeat the startup command afterwards.

### 5.3 Test the API transport

In another terminal:

```bash
curl -i 'http://localhost:8080/retail_test/odata/standard.odata/$metadata'
```

Quote this URL with single quotes so that the shell does not expand `$metadata`. It must be a plain URL, not a Markdown hyperlink pasted into Terminal.

The actual response was HTTP 200 with `Content-Type: application/xml;charset=utf-8` and `DataServiceVersion: 3.0`. XML included the `EnterpriseV8` entity container, but initially no entity sets. This demonstrated that the server and route worked; it did **not** demonstrate that business data were exposed.

The first Python discovery similarly reported:

```text
Connection successful
Available entities: []
```

This was resolved by explicitly selecting the metadata objects to expose, not by recreating the database or changing the Python client.

## 6. Create the external data processor and managed form

The platform's HTTP publication and its OData **object selection** are separate. We enabled OData in YAML in step 5; here we specify which objects are accessible through standard OData in this infobase.

### 6.1 Create the external processor (`.epf`)

1. Stop the standalone server with Ctrl+C and close any connected sessions.
2. Launch RetailTest in **Designer**. Make sure its configuration tree contains the objects from step 3.
3. Select **File → New** and choose **External data processor** (Внешняя обработка); do not choose an external report.
4. In the external processor editor, set **Name** to `EnableOData`. A synonym such as “Enable OData” is optional.
5. Open its **Forms** section. Click the add/new form control (green plus), or the default form creation control if shown.
6. Use the managed data processor form option in the wizard; set its name to `Form` and finish. Set it as the main/default form of the external processor if it is not already selected.
7. The form designer should now show:
   - Left top: **Elements**, including a root `Form` and the command bar.
   - Right top: **Attributes**, usually including `Object` with type `ExternalDataProcessor.EnableOData`.
   - Bottom tabs **Form** and **Module**.
8. You do **not** need to add input fields, buttons, new attributes, or a command. The processor runs when the form is created on the server.

### 6.2 Link the server-side form event

This is the important part: a procedure in the code editor is not automatically an event handler merely because it has a matching name.

1. On the **Form** tab, select or double-click the *root* `Form` element on the left, not the command bar or the `Object` attribute.
2. Open its property palette. Scroll to the form events and find **OnCreateAtServer** (ПриСозданииНаСервере).
3. Use the event's create/open-handler control (usually a small magnifying glass/open button or ellipsis), and let Designer generate the handler in the form module.
4. Go to the bottom **Module** tab. If a handler was generated, retain the original procedure signature and replace only its body.
5. Use the following code (also stored in [bsl/enable_odata.bsl](bsl/enable_odata.bsl)):

```bsl
&AtServer
Procedure OnCreateAtServer(Cancel, StandardProcessing)
    PublishedObjects = New Array;
    PublishedObjects.Add(Metadata.Catalogs.Products);
    PublishedObjects.Add(Metadata.Catalogs.Manufacturers);
    PublishedObjects.Add(Metadata.Catalogs.Warehouses);
    PublishedObjects.Add(Metadata.Documents.SupplierInvoice);
    PublishedObjects.Add(Metadata.Documents.SalesInvoice);
    PublishedObjects.Add(Metadata.AccumulationRegisters.ProductsInWarehouses);

    SetStandardODataInterfaceContent(PublishedObjects);
EndProcedure
```

6. Verify that the OnCreateAtServer event in the form properties points to this exact handler. If it does not, assign it there; otherwise the form may open without doing anything.
7. Use Designer's module syntax check if available, save the external processor as `EnableOData.epf` in a local development folder, and close Designer.

The six metadata objects above are sufficient for our demo. The platform also emits corresponding document line-table entities and register record-type metadata, so there were nine exposed entities in the actual metadata.

**Warning:** `SetStandardODataInterfaceContent` replaces the selected publication content. Do not execute this demo processor on a customer database without first reviewing, preserving and approving the existing exposure and permissions. Exposing an object does not bypass the caller's access rights.

### 6.3 Execute the processor in Enterprise mode

1. Start the **same RetailTest** infobase in 1C:Enterprise mode using the launcher, with the local server still stopped.
2. Use an approved local administrator/developer account. From the application menu choose **File → Open** (in some managed interfaces this is under the service/settings menu), and select the saved `EnableOData.epf`.
3. Confirm execution only if it is the processor you created and trust. Do not disable global security or safe-mode controls for unrelated processors. If policy prevents execution, ask the test environment administrator for an approved method.
4. The form may appear empty except for its command bar. That is expected: the server-side handler already ran when the form opened. If there is a script error, correct it in Designer before proceeding.
5. Close the processor and Enterprise client. Restart `ibsrv` using step 5.2.
6. Run the metadata curl command again.

## 7. Verify all nine OData entities

Observed exposed entity names after executing the external processor:

```text
AccumulationRegister_ProductsInWarehouses
AccumulationRegister_ProductsInWarehouses_RecordType
Catalog_Warehouses
Document_SalesInvoice
Document_SalesInvoice_Products
Document_SupplierInvoice
Document_SupplierInvoice_Products
Catalog_Manufacturers
Catalog_Products
```

Test a readable entity:

```bash
curl -i 'http://localhost:8080/retail_test/odata/standard.odata/Catalog_Products?$format=json'
```

A JSON response contains a `value` collection with rows. For example, a local synthetic product has `Ref_Key`, `Code`, `Description`, `Manufacturer_Key`, and `DeletionMark`. The platform uses references (GUIDs) to relate objects; a product code or human-readable name should not be treated as a globally unique key.

Header and line-table entities provide two ways to retrieve sales lines. A sales document response also contains its nested `Products` rows.

## 8. Connect Python and inspect real data

From a clone of the branch containing this example (or after it is merged, the default branch):

```bash
cd examples/1c
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt

export ONEC_URL='http://localhost:8080/retail_test/odata/standard.odata'
```

For an already authenticated or openly accessible **loopback lab** as used in our first test, no Python login settings are required. If your infobase requires Basic authentication, configure `ONEC_USERNAME` and `ONEC_PASSWORD` locally without putting real credentials in source files, version control or terminal history.

### 8.1 Minimal connection test (no external Python package needed)

Run this in the examples directory after starting `ibsrv`:

```bash
python - <<'PYTHON'
import xml.etree.ElementTree as ET
from one_c_client import OneCClient

client = OneCClient.from_env()
root = ET.fromstring(client.metadata())
entities = [
    node.attrib["Name"]
    for node in root.iter()
    if node.tag.endswith("}EntitySet")
]
print("Connection successful")
print("Available entities:", entities)
assert "Catalog_Products" in entities, "Product catalog not exposed"
for product in client.list("Catalog_Products"):
    print(product["Code"], product["Description"])
PYTHON
```

The actual experiment returned three sample products. The reusable client is [one_c_client.py](one_c_client.py).

### 8.2 Read all relevant entities and calculate balances

```bash
python pull_data.py
```

This prints sample records from products, manufacturers, warehouses, sales, supplier invoices and accumulation register movements.

How joins work:

| Source | Join |
|---|---|
| Product catalog | `Products.Manufacturer_Key` → manufacturer `Ref_Key` |
| Sales or supplier invoice | `Warehouse_Key` → warehouse `Ref_Key` |
| Invoice line | `Product_Key` → product `Ref_Key`; line `Ref_Key` → parent invoice `Ref_Key` |
| Accumulation register record | `Recorder` + `Recorder_Type` → source document; line `Warehouse_Key` + `Product_Key` → stock key |

Illustrative subset of the observed initial data:

| Movement | Warehouse | Product | Quantity | Effect |
|---|---|---|---:|---:|
| Posted supplier invoice | Warehouse_1 | Product_1 | 1 | +1 |
| Posted supplier invoice | Warehouse_1 | Product_2 | 5 | +5 |
| Posted sales invoice | Warehouse_1 | Product_2 | 1 | −1 |
| Unposted sales draft | Warehouse_1 | Product_2 | 99 | 0 |

The quantity-99 draft was visible as a document with `Posted: false`, but it did not create an active expense movement. We took only active register movements and reconciled the original sample inventory:

```text
Warehouse_1 Product_1 1
Warehouse_1 Product_2 4
```

For this small demo, balance = sum of active Receipt quantities minus active Expense quantities per product and warehouse. Use exact decimal arithmetic. Production stock balance calculation needs the actual register semantics and complete movements or an appropriate balance function/snapshot; do not assume the demo has all operations.

### 8.3 Retrieve sales receipts (polling)

```bash
python get_receipts.py
```

The example joins products and warehouses to posted, non-deleted SalesInvoice documents, retaining the document GUID, version, date, line quantities, prices and amounts. The demo has SalesInvoice, not a dedicated fiscal cash receipt entity. In a real store configuration, the receipt entity and sync timing can differ.

To watch:

```bash
python get_receipts.py --watch --interval 2
```

The script first establishes a baseline. While it is running, create a new sale in the same published infobase, for example by running step 9 in another terminal (or via a compatible client connected to the running server). A newly visible or changed posted invoice should appear as `sale.upsert`. Stop with Ctrl+C. This polling script uses an in-memory baseline and full scans, so restart loses that baseline; it is not production change-data capture. Live watch behavior remains to be verified on the original Mac.

### 8.4 Retrieve only the latest receipts or receipts from the last X minutes

The original live receipt experiment queried `Document_SalesInvoice`, selected posted documents, fetched each full document by its GUID, and printed its lines and total using decimal arithmetic. The following two scripts follow that pattern with the existing read-only Python connector, which needs no `requests` dependency.

**Latest 10 receipts:** [get_last_10_receipts.py](get_last_10_receipts.py)

```bash
python get_last_10_receipts.py
python get_last_10_receipts.py --limit 25
```

The server-side OData query uses `$filter=Posted eq true and DeletionMark eq false`, `$orderby=Date desc,Ref_Key desc`, and `$top=10` by default. Each selected GUID is used to fetch its complete document. If fewer than ten posted receipts are available, the script returns fewer. If descending date ordering is visibly ignored by the test server, the script warns and scans the demo; you can independently force a full demo scan using `--scan`. That fallback is for small test databases only. A capped response cannot always prove that the server returned the correct latest records.

**Receipts from the last X minutes:** [get_receipts_last_minutes.py](get_receipts_last_minutes.py)

```bash
python get_receipts_last_minutes.py --minutes 5
python get_receipts_last_minutes.py --minutes 30 --timezone Asia/Yerevan
python get_receipts_last_minutes.py --minutes 60 --page-size 500
```

The script computes inclusive start and end times, asks 1C to filter with its OData v3 date literal, and reads all matching pages. For example, a 10-minute window ending at 19:10 would query:

```text
Posted eq true and DeletionMark eq false
and Date ge datetime'2026-12-17T19:00:00'
and Date le datetime'2026-12-17T19:10:00'
```

The default uses the computer's local time, which must match the infobase's document time. Specify the 1C document time zone when running elsewhere. This simple lab treats dates as local wall-clock seconds and is not DST-transition-aware. The document's Date is its business date, **not necessarily its actual creation, posting, or central synchronization timestamp**. Backdated or late-synchronized sales may therefore be missed by a recent-date query. Production needs durable change tracking or an overlapping window plus reconciliation and deduplication. Both scripts filter drafts and deletion-marked documents, use GET only, and print receipt ID, number, date, warehouse, item quantity, unit price, amount and exact decimal total. If receipts change between list and detail reads, the count can be smaller. The shared query/formatting implementation is [receipt_queries.py](receipt_queries.py). The five new automated tests verify the query parameters, paging, local order fallback, draft exclusion and decimal output with Python mocks; the new time-filter and ordering queries still require a live check on your 1C Mac.

#### Evidence: actual receipt retrieval on the Mac

![Original terminal screenshot of two posted SalesInvoice results](screenshots/receipt-retrieval-live.webp)

The screenshot supplied on 17 December 2026 shows two successfully retrieved posted documents: one with a line of 1 × 850 (total 850) and the synthetic sale with 7 × 300 (total 2,100). It shows details retrieved through OData, not proof that the new date-window filter works. The second receipt is newer although it is displayed second, so the screenshot itself does not establish descending server order. The new scripts explicitly request newest-first ordering and return selected details newest-first.

## 9. Push a synthetic purchase and sale through Python

Only use the separate local RetailTest database. First back it up if you want to restore the original data.

```bash
python push_test_transactions.py
```

The default is dry-run; to opt into actual test writes:

```bash
python push_test_transactions.py --execute
```

The example creates a uniquely named warehouse and product, linked to an existing active manufacturer. It creates the following documents:

| Action | Quantity | Posted? | Stock |
|---|---:|---|---:|
| Supplier invoice | 100 | Yes | 100 |
| Sales invoice | 7 | Yes | 93 |
| Another sales invoice (draft) | 50 | No | 93 |

In OData, creating a document and posting it are distinct actions. The client first sends a JSON POST to the relevant document entity, reads the returned `Ref_Key`, then calls the entity action using an HTTP POST:

```text
POST /Document_SupplierInvoice
POST /Document_SupplierInvoice(guid'<document GUID>')/Post()
POST /Document_SalesInvoice
POST /Document_SalesInvoice(guid'<document GUID>')/Post()
```

All paths are relative to the configured standard OData base URL. The draft is created without calling the posting action. The client verifies the posted flag on the documents and computes the final stock for the isolated product/warehouse using the register.

Observed result from our original live Python experiment:

```text
Created document: [GUID]
Posted: Document_SupplierInvoice [GUID]
Created document: [GUID]
Posted: Document_SalesInvoice [GUID]
Created document: [GUID]
Expected stock: 93
Actual stock: 93
TEST PASSED
```

The packaged script in this repo reproduces that scenario; its dry-run and local tests were checked, but the exact packaged version has not been rerun against the Mac. Written records persist; do not blindly retry POSTs after ambiguous network failures. Restore a test backup or use the next unique product/warehouse if repeating the experiment.

## 10. Optional: 1C actively pushes receipts to Retail Intelligence

This goes beyond the verified OData connection. We tested the Python HTTP receiver locally with a synthetic sender; we have not confirmed an actual 1C-originated webhook yet.

### 10.1 Start the Python receiver

From `examples/1c`, terminal A:

```bash
source .venv/bin/activate
export RI_WEBHOOK_TOKEN='local-demo-token'
uvicorn webhook_receiver:app --host 127.0.0.1 --port 8000
```

In terminal B:

```bash
source .venv/bin/activate
export RI_WEBHOOK_TOKEN='local-demo-token'
python test_webhook.py
python show_inbox.py
```

Expected:

```text
{'accepted': True, 'duplicate': False}
{'accepted': True, 'duplicate': True}
WEBHOOK TEST PASSED
```

The sample sender deliberately submits the same event ID and payload twice. The SQLite inbox accepts the first and identifies the second as a duplicate. This proves the HTTP receiver and idempotency logic, not that 1C actually sent a receipt.

### 10.2 Configure a temporary event subscription in the test infobase

1. Stop `ibsrv`, close Enterprise sessions, and open RetailTest in Designer.
2. Open the configuration tree and expand **Common → Common modules**.
3. Add a common module named `RIWebhookDemo`. Set its server execution property, and use an exported procedure accessible to the server-side event subscription. Leave client execution disabled unless required by your configuration.
4. Paste [bsl/webhook_demo.bsl](bsl/webhook_demo.bsl). Replace the local test token placeholder with the same development token used in the Python terminal, **in your local Designer only**.
5. Expand **Common → Event subscriptions**. Add a subscription, for example `RIOnSalePosting`.
6. Set its source to the SalesInvoice document object (`DocumentObject.SalesInvoice`), select the **Posting** event, and choose `RIWebhookDemo.SendSaleOnPosting` as its handler. Use Designer's handler selector so the signature is compatible with the event.
7. Check BSL syntax and apply the updated configuration to the test database. If a property, event signature or type is not compatible with your platform version, resolve it in Designer before testing. This BSL example is uncompiled here.
8. Close Designer; restart `ibsrv`. Keep Python's receiver running.
9. In another terminal, execute a local synthetic sale via step 9. Inspect Python's inbox with `python show_inbox.py`. A successful callback should contain a sale GUID, warehouse, products and quantities.
10. Remove the temporary subscription after testing; update the database configuration and restart if required.

The expected event type for this specific demo is `sale.posting_demo`, because the handler can run before the transaction has committed. Never interpret this as a guaranteed completed sale. If the transaction rolls back after HTTP delivery, the external event would be wrong. Direct network calls can also slow down posting.

### 10.3 Production design (recommended, not yet built)

```text
1C transaction / correction / unposting
  -> committed event in transactional outbox
  -> scheduled sender with retries
  -> HTTPS Retail Intelligence API
  -> unique durable inbox, normalized sales records
  -> analytics and periodic reconciliation
```

In production, do not call an external network service directly during the sales-posting transaction. Store stable event IDs and payloads atomically in a local outbox, dispatch after commit, retry without blocking checkout, and make ingestion idempotent. Handle reversals, corrections, returns, and delayed store-to-central synchronization. If a supermarket cannot install an approved extension, use periodic authorized read-side ingestion instead. See the README for design details.

## 11. Troubleshooting checklist

| Symptom | What to check |
|---|---|
| Platform opens an empty screen | Is there an actual business configuration and data? Inspect Designer and restore/import a compatible demo. |
| `find ... -name ibsrv` returns nothing | Verify suitable installed platform/server components. Thin clients or training distributions may not provide the binary. |
| Web servers not found | Use the standalone server method in this guide rather than the conventional web-server publication dialog. |
| YAML parse/configuration error | Recreate the YAML with the ASCII-space `printf` command; inspect indentation. |
| Database not found | Confirm `"$HOME/Documents/RetailTest/1Cv8.1CD"` exists; pass the parent folder to `--database-path`. |
| Database locked or Designer cannot open it | Stop `ibsrv`, close Enterprise sessions, and ensure no process still uses the file. |
| Address in use | Check `lsof -nP -iTCP:8080 -sTCP:LISTEN`. Stop only the known prior test server or choose an unused port and update the read URL. The write example intentionally accepts only the original local URL. |
| Curl cannot connect | Check the server terminal for startup errors and ensure it reports “ready”. |
| HTTP 404 | Check the exact publication base `/retail_test`, HTTP gate and standard OData route. |
| 200 OK, but list of entities is empty | Run the external processor in Enterprise mode in that very same database. Check the managed form event binding, metadata object names, rights and restart. |
| 401/403 | Use correct approved user credentials and inspect object permissions. Never remove security on a customer database to make the test pass. |
| Entity or property not found | Read that instance's `$metadata`; do not assume all 1C configurations use English names or this structure. |
| Sale visible, stock unchanged | Check `Posted`, deletion mark, active register movements, product/warehouse references and posting logic. Creation alone is not posting. |
| Python not seeing a new sale | Run watcher before generating the sale; use the same published infobase; confirm the new invoice is posted and not marked for deletion. |
| Webhook no receipt | Check Python terminal, port 8000, token, subscription event/handler, connectivity from server process, and whether posting actually ran. The synthetic test isolates receiver from BSL. |

If you need to diagnose further, capture the server log, HTTP status/body (with customer data and secrets removed), and the entity/field names from metadata rather than copying entire databases.

## 12. Verification status

| Check | Status |
|---|---|
| macOS standalone server startup | Observed working |
| OData metadata, HTTP 200 / v3 | Observed working |
| External processor / metadata exposure | Observed nine entities after setup |
| Python data pulls from 1C | Observed live records |
| Original warehouse stock calculation | Verified 1 and 4 units |
| Original live synthetic write experiment | Verified 100 − 7 = 93, draft excluded |
| Packaged Python examples | Ten local automated tests passed (including five new receipt-query tests); HTTP receiver smoke test passed |
| New last-10 and time-window queries | Python mock tests passed; exact new queries pending live 1C check |
| Packaged write script against the original Mac | Pending rerun |
| Actual 1C-to-Python outbound webhook | Pending BSL compilation and live test |
| Production deployment, permissions, schema mapping, durable outbox | Not implemented |

Run the local Python tests again with:

```bash
python -m unittest discover -s tests -v
```

## 13. Official platform references

- [Developer/community license](https://1c-dn.com/1c_enterprise/get_community_license/) and [activation/download FAQ](https://1c-dn.com/1c_enterprise/frequently_asked_questions/)
- [1C 8.3.27 Administrator Guide — file mode, installation and standalone server](https://1c-dn.com/library/tutorials/1c_enterprise_administrator_guide_file_mode_8_3_27/)
- [Create an infobase](https://1c-dn.com/library/tutorials/practical_developer_guide_creating_an_infobase/)
- [External data processors](https://1c-dn.com/1c_enterprise/external_data_processors/)
- [Managed form event-handler linkage](https://1c-dn.com/library/tutorials/practical_developer_guide_event_handler_procedures_in_form_modules/)
- [Example of creating OnCreateAtServer in Designer](https://1c-dn.com/library/tutorials/practical_developer_guide_lesson15_designer2/)
- [Standard OData object selection and global context methods](https://kb.1ci.com/1C_Enterprise_Platform/FAQ/Development/Integration/How_to_use_the_oData_protocol_when_publishing_an_infobase_to_web_server/)
- [Standard REST API publication (traditional web server approach)](https://kb.1ci.com/1C_Enterprise_Platform/FAQ/Development/Integration/Publishing_standard_REST_API_for_your_infobase/)

See [README.md](README.md) for quick-start commands and the standalone test suite.
