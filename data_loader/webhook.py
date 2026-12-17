"""Optional authenticated ingress. Run one binding per credential."""

import importlib
import os
import secrets
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException

from .connectors import enqueue
from .engine import database
from .mapping import load

Event = importlib.import_module("examples.1c.webhook_receiver").Event


def create_app():
    c = load(Path(os.environ["LOADER_CONFIG"]))
    a = c.source
    token = os.environ["RI_WEBHOOK_TOKEN"]
    if a.type != "inbox" or not token:
        raise ValueError("invalid webhook binding")
    app = FastAPI()
    db = database()

    @app.post("/api/v1/integrations/1c/events")
    def receive(event: Event, authorization: str = Header(default="")):
        if not secrets.compare_digest(
            authorization.encode(), ("Bearer " + token).encode()
        ):
            raise HTTPException(401)
        if event.source_id != a.source_id:
            raise HTTPException(403)
        if event.event_type != next(iter(c.entities.values())).entity:
            raise HTTPException(422)
        try:
            created = enqueue(
                db,
                a.tenant_id,
                a.source_id,
                event.event_id,
                event.model_dump(mode="json"),
            )
        except ValueError:
            raise HTTPException(409) from None
        return {"accepted": True, "duplicate": not created}

    return app
