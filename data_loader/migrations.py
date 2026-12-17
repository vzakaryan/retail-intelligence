"""Forward-only migrations. Append upgrades for changes to deployed databases."""

import sqlalchemy as sa

from .schema import meta


def initial(conn):
    meta.create_all(conn)


def purchases(conn):
    from sqlalchemy.schema import CreateColumn

    for table, columns in {
        "invoices": ["number"],
        "invoice_items": ["unit_price", "line_number"],
        "movements": ["recorder", "recorder_type", "direction"],
    }.items():
        existing = {c["name"] for c in sa.inspect(conn).get_columns(table)}
        for name in columns:
            if name not in existing:
                column = CreateColumn(meta.tables[table].c[name]).compile(
                    dialect=conn.dialect
                )
                conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {column}")


steps = [initial, purchases]


def upgrade(db):
    with db.begin() as conn:
        if db.dialect.name == "postgresql":
            conn.exec_driver_sql("SELECT pg_advisory_xact_lock(741052)")
        else:
            conn.exec_driver_sql("BEGIN IMMEDIATE")
        conn.exec_driver_sql(
            "CREATE TABLE IF NOT EXISTS loader_revision (revision INTEGER PRIMARY KEY)"
        )
        version = conn.scalar(sa.text("SELECT max(revision) FROM loader_revision")) or 0
        if version > len(steps):
            raise RuntimeError("database newer than loader")
        for i, step in enumerate(steps[version:], version + 1):
            step(conn)
            conn.execute(sa.text("INSERT INTO loader_revision VALUES (:i)"), dict(i=i))
