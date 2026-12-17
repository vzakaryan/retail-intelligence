"""Local, single-operator SQL integration console. One server process per state directory."""

import json
import os
import re
import sqlite3
import threading
import time
from contextlib import asynccontextmanager, closing
from pathlib import Path
from urllib.parse import quote

import yaml
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .connectors import SQL
from .engine import database, digest, now, sync
from .mapping import validate_config
from .onboarding import review_profile
from .schema import models, required

root = Path(__file__).parent


class Integration:
    def __init__(self, folder, name, url, profile):
        self.name = name
        self.url = url
        self.path = folder / (name + ".json")
        self.lock = threading.RLock()
        self.status = {}
        self.next_run = 0
        self.revision = ""
        self.data = (
            json.loads(self.path.read_text())
            if self.path.exists()
            else dict(profile=profile, active=False)
        )
        self.db = database("sqlite:///" + str(folder / (name + "-canonical.db")))

    def save(self, **changes):
        data = {**self.data, **changes}
        temp = self.path.with_suffix(".tmp")
        temp.write_text(json.dumps(data, ensure_ascii=False))
        temp.replace(self.path)
        self.data = data

    def adapter(self, c, base=None):
        return SQL(c, base, self.url)

    def config(self, profile, active=True):
        if profile.get("source", {}).get("type") != "sql":
            raise ValueError("SQL only")
        return validate_config(profile, active, review=True)

    def schema(self, c):
        with closing(self.adapter(c)) as a:
            return a.discover()

    def run(self):
        with self.lock:
            if not self.data["active"] or time.monotonic() < self.next_run:
                return
            started = time.monotonic()
            try:
                c = self.config(self.data["profile"])
                with closing(self.adapter(c)) as a:
                    if digest(a.discover()) != self.data["schema"]:
                        raise ValueError("schema changed")
                    result = sync(self.db, c, a, "incremental")
                self.status = result
            except Exception as exc:
                self.status = dict(error=type(exc).__name__, failed=1)
            self.status["finished"] = now().isoformat()
            period = self.data["profile"]["source"]["interval"]
            self.next_run = started + period * (
                1 + int((time.monotonic() - started) // period)
            )

    def action(self, op, body):
        with self.lock:
            if op == "stop":
                self.save(active=False)
                return self.summary()
            if op == "discover":
                c = self.config(self.data["profile"], False)
                return dict(
                    schema=self.schema(c),
                    profile=self.data["profile"],
                    **self.summary(),
                )
            if self.data["active"]:
                raise HTTPException(409, "Pause synchronization before editing.")
            if op == "save":
                profile = body["profile"]
                if profile["source"] != self.data["profile"]["source"]:
                    raise HTTPException(400, "Source binding changed.")
                profile["approved"] = False
                self.config(profile, False)
                self.save(profile=profile)
                self.revision = ""
                return dict(saved=True)
            c = self.config(self.data["profile"])
            if op == "review":
                self.revision = ""
                result = review_profile(c, root, self.adapter, True)
                if result["ready"]:
                    self.revision = digest([self.data["profile"], result["schema"]])
                return dict(result, revision=self.revision)
            if op == "start":
                seconds = body["seconds"]
                if type(seconds) != int or not 1 <= seconds <= 86400:
                    raise HTTPException(400, "Choose 1 to 86400 seconds.")
                schema = digest(self.schema(c))
                if (
                    not self.revision
                    or self.revision != body.get("revision")
                    or self.revision != digest([self.data["profile"], schema])
                ):
                    raise HTTPException(
                        409, "Review the current mapping and schema again."
                    )
                profile = json.loads(json.dumps(self.data["profile"]))
                profile["approved"] = True
                profile["source"]["interval"] = seconds
                self.next_run = 0
                self.status = {}
                self.save(profile=profile, active=True, schema=schema)
                return self.summary()
            raise HTTPException(404)

    def summary(self):
        return dict(
            name=self.name,
            active=self.data["active"],
            interval=self.data["profile"]["source"]["interval"],
            last=self.status,
        )


def create_app():
    folder = Path(
        os.environ.get("INTEGRATION_HOME", root / "private" / "console")
    ).resolve()
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    sources = {}
    for sample in sorted((root / "samples" / "customers").iterdir()):
        if not (sample / "profile.yaml").exists():
            continue
        path = folder / (sample.name + "-source.db")
        if not path.exists():
            with closing(sqlite3.connect(path)) as d:
                d.executescript((sample / "source.sql").read_text())
        profile = yaml.safe_load((sample / "profile.yaml").read_text())
        sources[sample.name] = Integration(
            folder,
            sample.name,
            "sqlite:///file:" + quote(str(path)) + "?mode=ro&uri=true",
            profile,
        )
    for key, url in os.environ.items():
        if re.fullmatch("RI_REPORT_[A-Z0-9_]+", key):
            name = "external-" + key[10:].lower()
            sources[name] = Integration(
                folder,
                name,
                url,
                dict(
                    source=dict(
                        type="sql", tenant_id=name, source_id="report", interval=300
                    ),
                    entities={},
                ),
            )
    stop = threading.Event()

    def worker(src):
        while not stop.is_set():
            src.run()
            stop.wait(0.2)

    @asynccontextmanager
    async def lifespan(app):
        threads = [
            threading.Thread(target=worker, args=(s,), daemon=True)
            for s in sources.values()
        ]
        for t in threads:
            t.start()
        yield
        stop.set()
        for t in threads:
            t.join()
        for s in sources.values():
            s.db.dispose()

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
    )

    @app.middleware("http")
    async def restrict(request: Request, call_next):
        origin = request.headers.get("origin")
        if request.url.path.startswith("/api/") and (
            request.headers.get("x-console") != "local"
            or (origin and origin != str(request.base_url).rstrip("/"))
        ):
            return JSONResponse({"detail": "Local console only"}, 403)
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; frame-ancestors 'none'; base-uri 'none'"
        )
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/")
    def home():
        return FileResponse(root / "console" / "index.html")

    @app.get("/api/sources")
    def index():
        return dict(
            sources=[s.summary() for s in sources.values()],
            fields={
                k: sorted(
                    set(t.c.keys()) - set("tenant source run uid ingested".split())
                )
                for k, t in models.items()
            },
            required={k: sorted(v) for k, v in required.items()},
        )

    @app.post("/api/{name}/{op}")
    def action(name: str, op: str, body: dict):
        if name not in sources:
            raise HTTPException(404)
        try:
            return sources[name].action(op, body)
        except HTTPException:
            raise
        except ValidationError as exc:
            raise HTTPException(422, "Check " + str(exc.errors()[0]["loc"])) from None
        except Exception as exc:
            detail = "Check tables, field paths, credentials and mapping rules."
            if isinstance(exc, KeyError):
                detail = "Missing mapped field or table."
            raise HTTPException(422, type(exc).__name__ + " · " + detail) from None

    app.mount("/assets", StaticFiles(directory=root / "console"))
    return app


if __name__ == "__main__":
    import uvicorn

    os.umask(0o077)
    uvicorn.run(create_app(), host="127.0.0.1", port=int(os.getenv("RI_PORT", "8765")))
