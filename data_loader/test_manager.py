import time

from fastapi.testclient import TestClient

from .manager import create_app


def test_console(tmp_path, monkeypatch):
    monkeypatch.setenv("INTEGRATION_HOME", str(tmp_path))
    with TestClient(create_app()) as client:
        assert client.get("/api/sources").status_code == 403
        client.headers.update({"X-Console": "local"})
        assert (
            client.get(
                "/api/sources", headers={"Origin": "https://example.org"}
            ).status_code
            == 403
        )
        for name, count in (("normalized", 6), ("ledger", 5), ("documents", 1)):

            def post(action, **data):
                return client.post(f"/api/{name}/{action}", json=data)

            view = post("discover").json()
            assert len(view["schema"]) == count
            profile = view["profile"]
            assert post("start", seconds=1).status_code == 409
            assert post("save", profile=profile).is_success
            report = post("review").json()
            assert report["ready"] and len(report["preview"]["receipt_items"]) == 3
            assert report["checks"]["sales"]["differences"] == []
            assert post("start", seconds=1, revision=report["revision"]).is_success
            assert post("save", profile=profile).status_code == 409
            for _ in range(60):
                state = post("discover").json()
                if state["last"]:
                    break
                time.sleep(0.05)
            assert state["last"]["inserted"] == 11
            assert not post("stop").json()["active"]
