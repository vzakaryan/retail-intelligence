"""Send a synthetic receipt twice; check the running Python receiver deduplicates."""
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from uuid import uuid4
from datetime import datetime, timezone

URL = "http://127.0.0.1:8000/api/v1/integrations/1c/events"


def main():
    token = os.environ["RI_WEBHOOK_TOKEN"]
    event = json.loads(Path(__file__).with_name("sample_event.json").read_text())
    event["event_id"] = str(uuid4())
    event["occurred_at"] = datetime.now(timezone.utc).isoformat()
    for expected_duplicate in (False, True):
        req = Request(URL, method="POST", data=json.dumps(event).encode(),
                      headers={"Content-Type": "application/json",
                               "Authorization": f"Bearer {token}"})
        with urlopen(req, timeout=5) as response:
            result = json.load(response)
        print(result)
        if result != {"accepted": True, "duplicate": expected_duplicate}:
            raise RuntimeError("Unexpected receiver response")
    print("WEBHOOK TEST PASSED")


if __name__ == "__main__":
    main()
