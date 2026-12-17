"""The same contract runs against every synthetic customer directory."""

import sqlite3
from decimal import Decimal as D
from pathlib import Path

import pytest
import sqlalchemy as sa
import yaml

from .connectors import SQL
from .discovery import suggest
from .engine import database, sync
from .mapping import load
from .onboarding import onboard
from .schema import models

fixtures = Path(__file__).parent / "samples" / "customers"


def verify(db, tenant):
    def records(name, *fields):
        table = models[name]
        q = sa.select(*(table.c[k] for k in fields)).where(table.c.tenant == tenant)
        with db.connect() as d:
            return sorted(map(tuple, d.execute(q)))

    assert records("products", "id", "name") == [("B", "Bread"), ("M", "Milk")]
    assert records("warehouses", "id", "name") == [("W", "Central")]
    assert records("receipts", "id", "warehouse", "posted", "event_time", "total") == [
        ("R1", "W", True, "2025-01-01T08:00:00+00:00", D("6.50")),
        ("R2", "W", True, "2025-01-02T08:00:00+00:00", D("1.50")),
    ]
    assert records(
        "receipt_items", "receipt", "product", "quantity", "unit_price", "amount"
    ) == [
        ("R1", "B", 1, D("1.50"), D("1.50")),
        ("R1", "M", 2, D("2.50"), 5),
        ("R2", "B", 1, D("1.50"), D("1.50")),
    ]
    assert records("movements", "recorder", "product", "warehouse", "quantity") == [
        ("R1", "B", "W", -1),
        ("R1", "M", "W", -2),
        ("R2", "B", "W", -1),
    ]


def test_customer_contract(tmp_path, monkeypatch):
    profiles = sorted(fixtures.glob("*/profile.yaml"))
    assert len(profiles) >= 3
    destination = database("sqlite:///" + str(tmp_path / "canonical.db"))
    tenants = set()
    for path in profiles:
        source = tmp_path / (path.parent.name + ".db")
        with sqlite3.connect(source) as d:
            d.executescript(path.with_name("source.sql").read_text())
        monkeypatch.setenv("REPORTING_DB", f"sqlite:///file:{source}?mode=ro&uri=true")
        original = source.read_bytes()
        assert onboard(path)["ready"]
        with pytest.raises(ValueError, match="approve"):
            load(path)
        profile = yaml.safe_load(path.read_text())
        profile["approved"] = True
        reviewed = tmp_path / "profile.yaml"
        reviewed.write_text(yaml.safe_dump(profile, sort_keys=False))
        cfg = load(reviewed)
        tenants.add(cfg.source.tenant_id)
        adapter = SQL(cfg, tmp_path)
        try:
            _, draft = suggest(cfg, adapter)
            assert not draft["approved"]
            reviewed.write_text(yaml.safe_dump(draft, sort_keys=False))
            assert load(reviewed, review=True) == cfg.model_copy(
                update={"approved": False}
            )
            for idx, mode in enumerate(("full", "full", "incremental", "reconcile")):
                result = sync(destination, cfg, adapter, mode)
                assert not result["failed"], result
                assert result["updated"] == 0
                assert result["inserted"] == (0 if idx else 11)
                if idx:
                    assert result["duplicates"] == 11
                if mode == "reconcile":
                    assert result["sales"]["groups"] == 3
                verify(destination, cfg.source.tenant_id)
        finally:
            adapter.close()
        assert source.read_bytes() == original
    assert len(tenants) == len(profiles)
    for tenant in tenants:
        verify(destination, tenant)
    destination.dispose()


def test_bad_grouping(tmp_path):
    from .mapping import Entity
    from .transforms import transform_rows

    e = Entity(
        entity="tickets",
        mapping={},
        group_by=["ticket"],
        consistent=["shop"],
        order="ticket",
        items={"section": "lines", "mapping": {}},
    )
    with pytest.raises(ValueError, match="inconsistent"):
        list(transform_rows(e, [dict(ticket=1, shop=1), dict(ticket=1, shop=2)]))
