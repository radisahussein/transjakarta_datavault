"""Fail when a mart in the given database differs from the one just built."""

import sys

import duckdb

con = duckdb.connect("datavault.duckdb", read_only=True)
con.execute(f"ATTACH '{sys.argv[1]}' AS committed (READ_ONLY)")

tables = [r[0] for r in con.execute(
    "SELECT table_name FROM information_schema.tables "
    "WHERE table_catalog = 'datavault' AND table_schema = 'main_marts'"
).fetchall()]
committed = {r[0] for r in con.execute(
    "SELECT table_name FROM information_schema.tables "
    "WHERE table_catalog = 'committed' AND table_schema = 'main_marts'"
).fetchall()}

bad = []
for t in tables:
    fresh, old = f"datavault.main_marts.{t}", f"committed.main_marts.{t}"
    if t not in committed or any(
        con.execute(f"SELECT COUNT(*) FROM (SELECT * FROM {a} EXCEPT ALL SELECT * FROM {b})").fetchone()[0]
        for a, b in ((fresh, old), (old, fresh))
    ):
        bad.append(t)

if bad:
    sys.exit(f"committed datavault.duckdb differs from a fresh build: {', '.join(bad)}")
print(f"{len(tables)} marts match")
