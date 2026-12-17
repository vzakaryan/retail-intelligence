"""Run a complete profile in a disposable destination, never the operational DB."""

from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

import sqlalchemy as sa

from .connectors import registry
from .engine import database, digest, sync
from .mapping import load
from .schema import models


def onboard(path):
    config = load(path, review=True)
    return review_profile(config, path.parent)


def review_profile(config, base, connector=None, preview=False):
    source = config.source
    if source.type == "inbox":
        raise ValueError("use a staged export for inbox review")
    targets = [n for n, e in config.entities.items() if e.owned]
    if not targets:
        raise ValueError("no owned entities")
    for name in list(targets):
        if config.entities[name].items:
            targets.append(name[:-1] + "_items")
    with (
        TemporaryDirectory() as folder,
        closing((connector or registry[source.type])(config, base)) as adapter,
    ):
        db = database("sqlite:///" + str(Path(folder) / "review.db"))
        try:
            report = dict(
                tenant=source.tenant_id,
                source=source.source_id,
                approved=config.approved,
                profile=digest(config.model_dump()),
                schema=digest(adapter.discover()),
            )
            failures = []
            for label, mode in [
                ("baseline", "full"),
                ("replay", "full"),
                ("reconciliation", "reconcile"),
            ]:
                result = sync(db, config, adapter, mode)
                report[label] = {
                    key: result[key]
                    for key in (
                        "extracted",
                        "inserted",
                        "updated",
                        "duplicates",
                        "failed",
                        "errors",
                    )
                }
                if preview and label == "reconciliation":
                    report["checks"] = {
                        k: result[k]
                        for k in ("sales", "purchases", "stock")
                        if k in result
                    }
                if result["failed"]:
                    failures.append(label)
                if label == "replay" and (result["inserted"] or result["updated"]):
                    failures.append("unstable replay")
                if failures:
                    break
            with db.connect() as d:
                counts = {
                    n: d.scalar(sa.select(sa.func.count()).select_from(models[n]))
                    for n in targets
                }
                if preview:
                    report["preview"] = {}
                    for n in targets:
                        t = models[n]
                        columns = [
                            col
                            for col in t.c
                            if col.name
                            not in ("tenant", "source", "uid", "run", "ingested")
                        ]
                        report["preview"][n] = [
                            {k: str(v) for k, v in r.items() if v is not None}
                            for r in d.execute(
                                sa.select(*columns).order_by(t.c.id).limit(20)
                            ).mappings()
                        ]
            report["counts"] = counts
            for name, count in counts.items():
                if count < config.minimum_rows.get(name, 1):
                    failures.append("insufficient " + name)
            report.update(failed=len(failures), issues=failures, ready=not failures)
            return report
        finally:
            db.dispose()
