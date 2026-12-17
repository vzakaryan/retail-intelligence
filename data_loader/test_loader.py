import json
import shutil
from decimal import Decimal
from pathlib import Path

import httpx
import openpyxl
import pytest
import sqlalchemy as s

from .connectors import SQL, Files, OData, Offline, enqueue
from .engine import audit, database, models, state, sync
from .mapping import Entity, load, normalize

samples = Path(__file__).parent / "samples"


@pytest.fixture
def lab(tmp_path):
    shutil.copytree(samples, tmp_path / "lab")
    p = tmp_path / "lab"
    c = load(p / "files.yaml")
    return database("sqlite://"), c, Files(c, p), p


def rows(db, t):
    with db.connect() as d:
        return d.execute(s.select(t)).mappings().all()


def test_replay(lab):
    db, c, f, p = lab
    assert sync(db, c, f)["inserted"] == 5
    assert sync(db, c, f)["duplicates"] == 5
    assert sync(db, c, f, "incremental")["skipped"] == 3
    assert not sync(db, c, f, "reconcile")["failed"]
    assert rows(db, models["receipts"])[0].total == Decimal("2.30")
    assert len(rows(db, models["warehouses"])) == 2
    c.source.tenant_id = "second"
    assert sync(db, c, f)["inserted"] == 5
    c.source.source_id = "replica"
    c.entities["receipts"].owned = False
    sync(db, c, f)
    assert len(rows(db, models["receipts"])) == 2


def test_correction(lab):
    db, c, f, p = lab
    sync(db, c, f)
    path = p / "receipts.json"
    r = json.loads(path.read_text())[0]
    r["Products"][0].update(Quantity=1, Amount=1.15)
    path.write_text(json.dumps([r]))
    assert sync(db, c, f, "reconcile")["failed"] == 1
    assert sync(db, c, f, "incremental")["updated"] == 2
    r.update(Posted=False, Products=[])
    path.write_text(json.dumps([r]))
    sync(db, c, f, "incremental")
    assert not rows(db, models["receipt_items"])
    assert not rows(db, models["receipts"])[0].posted


def test_failure(lab):
    db, c, f, p = lab
    path = p / "receipts.json"
    path.write_text(path.read_text().replace('"p"', '"unknown"'))
    assert sync(db, c, f)["failed"] == 1
    assert (
        len(rows(db, state)) == 2 and rows(db, audit)[0].reason == "unknown reference"
    )
    assert not rows(db, models["receipts"])
    path.write_text("[")
    old = rows(db, state)
    with pytest.raises(Exception):
        sync(db, c, f)
    assert rows(db, state) == old


def test_odata(lab):
    db, _, f, p = lab
    sync(db, f.c, f)
    c = load(p / "retailtest.yaml")
    c.source.batch = 1
    ref = "12345678-1234-1234-1234-123456789abc"
    receipt = json.loads((p / "receipts.json").read_text())[0]
    receipt["Ref_Key"] = ref

    reference = "1.25"

    def mock(req):
        assert req.method == "GET"
        name = req.url.path.split("/")[-1]
        if name == "$metadata":
            return httpx.Response(
                200,
                text='<Schema><EntityType Name="Catalog_Products"><Property Name="Description" Type="Edm.String"/></EntityType></Schema>',
            )
        if "guid" in name:
            return httpx.Response(200, json=receipt)
        i = int(req.url.params.get("$skip", 0))
        data = {
            "Catalog_Products": [dict(Ref_Key="p", Description="Milk", Code="001")],
            "Catalog_Warehouses": [
                dict(Ref_Key="w", Description="North"),
                dict(Ref_Key="s", Description="South"),
            ],
            "Document_SupplierInvoice": [],
            "Document_SalesInvoice": [dict(Ref_Key=ref)],
            "AccumulationRegister_ProductsInWarehouses_RecordType": [
                dict(
                    Recorder_Type=c.sales_recorder if kind == "Expense" else "Doc",
                    Recorder=ref,
                    LineNumber=i,
                    Warehouse_Key="w",
                    Product_Key="p",
                    Period="2025-01-01",
                    Active=active,
                    RecordType=kind,
                    Quantity=q,
                )
                for i, (active, kind, q) in enumerate(
                    [
                        (True, "Receipt", "3.25"),
                        (True, "Expense", "2"),
                        (False, "Receipt", "10"),
                    ],
                    1,
                )
            ],
            "Balance()": [
                dict(Warehouse_Key="w", Product_Key="p", QuantityBalance=reference)
            ],
        }[name]
        return httpx.Response(200, json={"value": data[i : i + 1]})

    a = OData(c, p)
    a.close()
    a.client = httpx.Client(transport=httpx.MockTransport(mock))
    assert a.discover()["Catalog_Products"]["Description"] == "Edm.String"
    assert sync(db, c, a)["inserted"] == 8
    assert sync(db, c, a)["duplicates"] == 8
    assert sync(db, c, a, "reconcile")["stock"][0]["matched"]
    reference = "2"
    mismatch = sync(db, c, a, "reconcile")
    assert mismatch["failed"] == 1 and mismatch["stock"][0]["delta"] == "-0.75"
    x, y = rows(db, models["receipt_items"])
    assert (x.amount, x.product, x.quantity) == (y.amount, y.product, y.quantity)
    with pytest.raises(ValueError):
        a.read("https://other.example/")


def test_sql_excel(lab, monkeypatch):
    db, c, f, p = lab
    wb = openpyxl.Workbook()
    wb.active.append(["name", "id"])
    wb.active.append(["Milk", "p"])
    wb.save(p / "x.xlsx")
    e = Entity(entity="x.xlsx", mapping={"id": "id", "name": "name"})
    assert list(f.rows(e))[0]["id"] == "p"
    monkeypatch.setenv("REPORTING_DB", "sqlite://")
    a = SQL(c, p)
    with a.db.begin() as d:
        d.exec_driver_sql("create table report as select 'p' as id")
    assert "report" in a.discover()
    assert list(a.rows(e.model_copy(update={"entity": "report"}))) == [{"id": "p"}]


def test_offline(lab):
    db, c, f, p = lab
    a = Offline.__new__(Offline)

    class Row(dict):
        is_empty = False

        def as_dict(self):
            return dict(self)

    ref = bytes(range(16))
    a.db = type("DB", (), {"tables": {"h": [Row(key=ref)], "l": [Row(parent=ref)]}})
    e = Entity(
        entity="h",
        mapping={"id": {"path": "key", "guid": True}},
        items={"table": "l", "parent": "parent", "section": "lines", "mapping": {}},
    )
    r = next(a.rows(e))
    assert len(r["lines"]) == 1
    assert (
        normalize("stores", {**e.mapping, "name": "x"}, dict(r, x="test"), "UTC")["id"]
        == "0c0d0e0f-0a0b-0809-0001-020304050607"
    )


def test_config(lab):
    db, c, f, p = lab
    path = p / "files.yaml"
    path.write_text(path.read_text().replace("name: Description", "typo: Description"))
    with pytest.raises(ValueError):
        load(path)
    assert enqueue(db, "t", "s", "1", {})
    assert not enqueue(db, "t", "s", "1", {})


def test_drift(lab):
    db, c, f, p = lab
    sync(db, c, f)
    previous = rows(db, state)
    (p / "products.csv").write_text("id,title\np,x\n")
    with pytest.raises(ValueError, match="schema changed"):
        sync(db, c, f)
    assert rows(db, state) == previous


def test_interval(lab):
    db, c, f, p = lab
    sync(db, c, f, start="2025-01-02")
    assert not rows(db, state) and not rows(db, models["receipts"])
    sync(db, c, f, "validate")
    assert not rows(db, models["receipts"])


def test_stock(lab):
    db, c, f, p = lab
    path = p / "stock.csv"
    path.write_text("id,sku,site,qty\n1,p,w,-1\n")
    c.entities["snapshots"] = Entity(
        entity="stock.csv",
        mapping=dict(id="id", warehouse="site", product="sku", quantity="qty"),
    )
    assert not sync(db, c, f)["failed"]
    path.write_text("id,sku,site,qty\n1,p,w,2\n")
    assert sync(db, c, f, "reconcile")["errors"] == {"difference snapshots quantity": 1}


def test_marker(lab):
    from .connectors import Connector

    db, c, f, p = lab
    c.source.type = "sql"
    c.entities = {
        "products": Entity(
            entity="catalog", cursor="changed", mapping=dict(id="key", name="title")
        )
    }

    class Feed(Connector):
        def rows(self, e, since=None):
            self.since = since
            yield dict(key="k", title="Tea", changed="2025-01-01T10:00:00")

    a = Feed(c, p)
    sync(db, c, a)
    sync(db, c, a, "incremental")
    assert a.since == "2025-01-01T09:55:00"


def test_webhook(lab, monkeypatch):
    from fastapi.testclient import TestClient

    from .connectors import Inbox
    from .webhook import create_app

    _, c, f, p = lab
    monkeypatch.setenv("LOADER_DB", "sqlite:///" + str(p / "events.db"))
    monkeypatch.setenv("LOADER_CONFIG", str(p / "inbox.yaml"))
    monkeypatch.setenv("RI_WEBHOOK_TOKEN", "test")
    db = database()
    sync(db, c, f)
    client = TestClient(create_app())
    body = dict(
        source_id="files",
        event_id="e",
        document_id="b",
        event_type="sale.posted",
        occurred_at="2025-01-01T12:00:00Z",
        payload=dict(
            warehouse_id="w",
            items=[dict(product_id="p", quantity=1, unit_price=2, amount=2)],
        ),
    )
    url = "/api/v1/integrations/1c/events"
    assert client.post(url, json=body).status_code == 401
    client.headers["Authorization"] = "Bearer test"
    assert client.post(url, json=body).json()["accepted"]
    assert client.post(url, json=body).json()["duplicate"]
    assert client.post(url, json=dict(body, document_id="x")).status_code == 409
    c = load(p / "inbox.yaml")
    a = Inbox(c, p)
    assert sync(db, c, a)["inserted"] == 2
    assert sync(db, c, a)["extracted"] == 0


def test_balance(lab):
    db, c, f, p = lab
    c.balance_check = True
    for name, content in [
        ("snapshots", "1,2025-01-01,3\n2,2025-01-03,1\n"),
        ("movements", "3,2025-01-02,-1\n"),
    ]:
        (p / name).write_text("id,date,qty\n" + content)
        c.entities[name] = Entity(
            entity=name,
            mapping={
                "id": "id",
                "quantity": "qty",
                "event_time": "date",
                "warehouse": {"constant": "w"},
                "product": {"constant": "p"},
            },
        )
    assert sync(db, c, f)["failed"] == 0
    assert sync(db, c, f, "reconcile")["errors"] == {"stock imbalance": 1}


def test_retry_and_links(lab, monkeypatch):
    _, _, _, p = lab
    c = load(p / "retailtest.yaml")
    a = OData(c, p)
    a.close()
    monkeypatch.setattr("time.sleep", lambda _: None)
    calls = []

    def handler(req):
        calls.append(req)
        if len(calls) == 1:
            return httpx.Response(503)
        if len(calls) == 2:
            return httpx.Response(
                200, json={"value": [{"id": "1"}], "odata.nextLink": "?page=2"}
            )
        assert req.url.params["page"] == "2"
        return httpx.Response(200, json={"value": [{"id": "2"}]})

    a.client = httpx.Client(transport=httpx.MockTransport(handler))
    assert len(list(a.rows(c.entities["products"]))) == 2
    assert a.retries == 1


def test_rules(lab):
    _, c, _, _ = lab
    from .mapping import Rule

    v = normalize(
        "movements",
        dict(
            id="id",
            product="p.id",
            warehouse=Rule(path="site", values={"A": "north"}),
            quantity=Rule(path="q", decimal_comma=True),
            posted="ok",
        ),
        {"id": "x", "site": "A", "p": {"id": "sku"}, "q": "-0,00000001", "ok": "false"},
        "UTC",
    )
    assert (
        v["quantity"] == Decimal("-0.00000001")
        and v["warehouse"] == "north"
        and not v["posted"]
    )
    with pytest.raises(ValueError):
        normalize("products", {"id": "key"}, {"key": "x"}, "UTC")


def test_purchase_reconciliation(lab):
    db, c, f, p = lab
    retail = load(p / "retailtest.yaml")
    c.purchase_recorder = retail.purchase_recorder
    for n in ["invoices", "movements"]:
        c.entities[n] = retail.entities[n].model_copy(
            update={"entity": n + ".json", "detail": ""}
        )
    line = dict(Product_Key="p", Quantity="1.25", Price="2", Amount="2.50")
    doc = dict(
        Ref_Key="inv",
        Posted=True,
        DeletionMark=False,
        Warehouse_Key="w",
        Date="2025-01-01",
        Products=[dict(line, LineNumber=i) for i in (1, 2)],
    )
    move = dict(
        Recorder_Type=c.purchase_recorder,
        Recorder="inv",
        LineNumber=1,
        Warehouse_Key="w",
        Product_Key="p",
        RecordType="Receipt",
        Quantity="2.50",
        Active=True,
        Period="2025-01-01",
    )

    def write():
        (p / "invoices.json").write_text(json.dumps([doc]))
        (p / "movements.json").write_text(json.dumps([move]))
        assert not sync(db, c, f)["failed"]
        return sync(db, c, f, "reconcile")["purchases"]

    assert write()["differences"] == []
    assert sync(db, c, f)["inserted"] == 0
    doc["Warehouse_Key"] = "s"
    report = write()
    assert report["purchased"] == report["received"]
    assert len(report["differences"]) == 2
    doc.update(Posted=False, Products=[])
    move.update(Active=False)
    assert write()["groups"] == 0
    assert not rows(db, models["invoice_items"])


def test_sales_exclusion_and_orphan_issue(lab):
    db, c, f, p = lab
    retail = load(p / "retailtest.yaml")
    c.sales_recorder = retail.sales_recorder
    c.entities["movements"] = retail.entities["movements"].model_copy(
        update={"entity": "issues.json"}
    )
    path = p / "receipts.json"
    sale = json.loads(path.read_text())[0]
    sale["Products"] *= 2
    path.write_text(
        json.dumps(
            [
                sale,
                dict(sale, Ref_Key="draft", Posted=False),
                dict(sale, Ref_Key="void", DeletionMark=True),
            ]
        )
    )
    issue = dict(
        Recorder_Type=c.sales_recorder,
        Recorder="a",
        LineNumber=1,
        Warehouse_Key="w",
        Product_Key="p",
        RecordType="Expense",
        Quantity="4",
        Active=True,
        Period="2025-01-01",
    )
    draft = dict(issue, Recorder="draft", Active=False)

    def check():
        (p / "issues.json").write_text(json.dumps([issue, draft]))
        assert not sync(db, c, f)["failed"]
        return sync(db, c, f, "reconcile")

    result = check()
    assert not result["failed"]
    report = result["sales"]
    assert (
        report["excluded_unposted"] == 1
        and report["receipts"] == 1
        and report["lines"] == 2
    )
    assert report["sold"] == report["issued"] == "4"
    draft["Active"] = True
    result = check()
    assert (
        result["failed"] == 1
        and result["sales"]["differences"][0]["receipt"] == "draft"
    )
    issue["Active"] = False
    result = check()
    assert result["sales"]["sold"] == result["sales"]["issued"]
    assert result["failed"] == 2


def test_schedule(lab, monkeypatch, capsys):
    from . import scheduler

    db, c, f, p = lab
    current = [0]
    starts = []

    class Stop:
        def is_set(self):
            return False

        def wait(self, delay):
            current[0] += delay

    def run(*args):
        starts.append(current[0])
        if len(starts) == 1:
            current[0] += 12
            raise TimeoutError("private")
        return sync(*args)

    monkeypatch.setattr(scheduler, "sync", run)
    assert scheduler.poll(c, p, db, 5, 3, Stop(), lambda: current[0]) == 1
    assert starts == [0, 15, 20]
    output = capsys.readouterr().out
    assert "private" not in output
    reports = list(map(json.loads, output.splitlines()))
    assert reports[0]["missed_ticks"] == 2 and reports[2]["skipped"] == 3


def test_other_supermarket(lab):
    db, c, f, p = lab
    (p / "goods.csv").write_text("Title;SKU\nTea;0007\n")
    (p / "other.yaml").write_text("""approved: true
source: {type: file, tenant_id: another, source_id: branch, interval: 15}
entities:
  products:
    entity: goods.csv
    delimiter: ";"
    mapping: {id: SKU, name: Title}
""")
    profile = load(p / "other.yaml")
    assert sync(db, profile, Files(profile, p), "incremental")["inserted"] == 1
    product = rows(db, models["products"])[0]
    assert (product.id, product.name) == ("0007", "Tea")
