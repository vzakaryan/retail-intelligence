"""One polling process per approved source profile."""

import json
import signal
import time
from threading import Event

from .connectors import registry
from .engine import database, now, sync


def poll(config, base, db, seconds, cycles, stop, clock=time.monotonic):
    source = config.source
    deadline = clock()
    attempt = 0
    failed = False
    while not stop.is_set():
        attempt += 1
        report = dict(
            tenant=source.tenant_id,
            source=source.source_id,
            cycle=attempt,
            started=now().isoformat(),
        )
        try:
            adapter = registry[source.type](config, base)
            try:
                metrics = sync(db, config, adapter, "incremental")
            finally:
                adapter.close()
            report.update(metrics)
            failed |= bool(metrics["failed"])
        except Exception as exc:
            # Never send raw upstream payloads or connection strings to logs.
            report["error"] = type(exc).__name__
            failed = True
        deadline += seconds
        current = clock()
        missed = max(0, int((current - deadline) // seconds) + 1)
        deadline += missed * seconds
        report["missed_ticks"] = missed
        print(json.dumps(report), flush=True)
        if cycles and attempt >= cycles:
            break
        stop.wait(max(0, deadline - clock()))
    return int(failed) if cycles else 0


def schedule(config, base, seconds=None, cycles=None):
    stop = Event()

    def shutdown(*_):
        stop.set()

    db = database()
    previous = {s: signal.signal(s, shutdown) for s in (signal.SIGINT, signal.SIGTERM)}
    try:
        return poll(config, base, db, seconds or config.source.interval, cycles, stop)
    finally:
        for sig, handler in previous.items():
            signal.signal(sig, handler)
        db.dispose()
