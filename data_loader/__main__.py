import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

import httpx
import yaml

from .connectors import registry
from .discovery import suggest
from .engine import database, now, query, runs, state, sync
from .mapping import load


def main():
    p = argparse.ArgumentParser()
    p.add_argument(
        "command",
        choices="connect discover generate-mapping validate sync status reconcile schedule onboard".split(),
    )
    p.add_argument("--config", type=Path, required=True)
    p.add_argument("--json", action="store_true")
    g = p.add_mutually_exclusive_group()
    g.add_argument("--full", action="store_true")
    g.add_argument("--incremental", action="store_true")
    p.add_argument("--start")
    p.add_argument("--end")
    p.add_argument(
        "--seconds",
        type=int,
        help="Polling interval override for schedule (default source.interval)",
    )
    p.add_argument("--cycles", type=int, help="Stop schedule after this many attempts")
    x = p.parse_args()
    cmd = x.command
    if cmd == "schedule":
        if x.start or x.end or x.full or x.incremental:
            p.error("schedule always uses unrestricted incremental sync")
        if any(i is not None and i < 1 for i in (x.seconds, x.cycles)):
            p.error("seconds and cycles must be positive")
        from .scheduler import schedule

        return schedule(load(x.config), x.config.parent, x.seconds, x.cycles)
    if x.seconds is not None or x.cycles is not None:
        p.error("seconds and cycles require schedule")
    if cmd == "onboard":
        from .onboarding import onboard

        result = onboard(x.config)
        print(json.dumps(result, indent=None if x.json else 2))
        return int(bool(result["failed"]))
    c = load(x.config, cmd in ("sync", "validate", "reconcile"))
    a = c.source
    key = dict(tenant=a.tenant_id, source=a.source_id)
    if cmd == "status":
        with database().connect() as d:
            checkpoints = [dict(r) for r in d.execute(query(state, key)).mappings()]
            for r in checkpoints:
                r["age_seconds"] = int(
                    (now() - datetime.fromisoformat(r["success"])).total_seconds()
                )
                r["late"] = r["age_seconds"] > a.interval
            last = (
                d.execute(query(runs, key).order_by(runs.c.started.desc()).limit(1))
                .mappings()
                .first()
            )
            result = dict(
                checkpoints=checkpoints,
                last=dict(last or {}),
                never_synced=sorted(
                    {n for n, e in c.entities.items() if e.owned}
                    - {r["entity"] for r in checkpoints}
                ),
            )
    else:
        adapter = registry[a.type](c, x.config.parent)
        try:
            if cmd == "connect":
                result = dict(connected=True, entities=len(adapter.discover()))
            elif cmd in ("discover", "generate-mapping"):
                result, draft = suggest(c, adapter)
                if cmd == "generate-mapping":
                    print(
                        json.dumps(draft, ensure_ascii=False)
                        if x.json
                        else yaml.safe_dump(draft, allow_unicode=True, sort_keys=False)
                    )
                    return 0
            else:
                mode = (
                    ("incremental" if x.incremental else "full")
                    if cmd == "sync"
                    else cmd
                )
                result = sync(
                    database(),
                    c,
                    adapter,
                    mode,
                    x.start,
                    x.end,
                    lambda m: print(json.dumps(m), file=sys.stderr),
                )
        finally:
            adapter.close()
    print(json.dumps(result, ensure_ascii=False, indent=None if x.json else 2))
    return int(bool(result.get("failed")))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        transient = (
            isinstance(exc, (httpx.TransportError, TimeoutError))
            or isinstance(exc, httpx.HTTPStatusError)
            and exc.response.status_code in (429, 500, 502, 503, 504)
        )
        print(
            json.dumps(
                dict(
                    error=type(exc).__name__,
                    transient=transient,
                    detail=str(exc)
                    if type(exc) == ValueError
                    and str(exc).startswith(
                        (
                            "schema changed",
                            "review and approve",
                            "offline copy",
                            "unsafe URL",
                            "unsupported 1CD",
                            "use modification",
                            "invalid header",
                        )
                    )
                    else "Check configuration, source permissions and schema",
                )
            ),
            file=sys.stderr,
        )
        sys.exit(2)
