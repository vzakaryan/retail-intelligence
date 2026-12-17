"""Local FastAPI example: durable, idempotent inbox for 1C push events."""
import hashlib
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

DB = Path(os.getenv("RI_INBOX_DB", "ri_inbox.sqlite3"))
TOKEN = os.getenv("RI_WEBHOOK_TOKEN")
app = FastAPI(title="Retail Intelligence 1C demo inbox")

class Event(BaseModel):
    event_id: str = Field(min_length=1, max_length=128)
    source_id: str = Field(min_length=1, max_length=128)
    event_type: str = Field(min_length=1, max_length=128)
    document_id: str = Field(min_length=1, max_length=128)
    occurred_at: datetime
    payload: dict


def persist(event: Event):
    body = json.dumps(event.model_dump(mode="json"), sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    digest = hashlib.sha256(body.encode()).hexdigest()
    with sqlite3.connect(DB, timeout=10) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS inbox (
            source_id TEXT NOT NULL, event_id TEXT NOT NULL,
            body TEXT NOT NULL, digest TEXT NOT NULL, received_at TEXT NOT NULL,
            PRIMARY KEY (source_id, event_id))""")
        cur = db.execute("INSERT OR IGNORE INTO inbox VALUES (?, ?, ?, ?, ?)",
                         (event.source_id, event.event_id, body, digest, datetime.now(timezone.utc).isoformat()))
        created = cur.rowcount == 1
        prior = db.execute("SELECT digest FROM inbox WHERE source_id=? AND event_id=?",
                           (event.source_id, event.event_id)).fetchone()[0]
        if prior != digest:
            raise HTTPException(409, "Event ID reused with different payload")
    return {"accepted": True, "duplicate": not created}


@app.post("/api/v1/integrations/1c/events")
def receive(event: Event, authorization: str = Header(default="")):
    if not TOKEN:
        raise HTTPException(503, "RI_WEBHOOK_TOKEN is not configured")
    if not secrets.compare_digest(authorization.encode(), ("Bearer " + TOKEN).encode()):
        raise HTTPException(401, "Unauthorized")
    return persist(event)
