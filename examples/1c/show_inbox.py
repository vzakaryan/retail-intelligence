"""Print stored test receipt payloads; only use with synthetic/local data."""
import json
import os
import sqlite3
from pathlib import Path

db_path = Path(os.getenv("RI_INBOX_DB", "ri_inbox.sqlite3"))
if not db_path.is_file():
    raise SystemExit("No inbox database yet. Start receiver and send a receipt.")
with sqlite3.connect(db_path.resolve().as_uri() + "?mode=ro", uri=True) as db:
    for (body,) in db.execute("SELECT body FROM inbox ORDER BY received_at"):
        print(json.dumps(json.loads(body), indent=2, ensure_ascii=False))
