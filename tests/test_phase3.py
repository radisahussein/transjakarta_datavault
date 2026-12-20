def test_int_trips_enriched_row_count(con):
    n = con.execute("SELECT COUNT(*) FROM main_intermediate.int_trips_enriched").fetchone()[0]
    assert n == 182520, f"Expected 182520, got {n}"


def test_int_trips_enriched_tap_out_count(con):
    n = con.execute(
        "SELECT COUNT(*) FROM main_intermediate.int_trips_enriched WHERE has_tap_out"
    ).fetchone()[0]
    assert n == 176_053


def test_mart_daily_ridership_totals_match(con):
    mart_total = con.execute("SELECT SUM(total_trips) FROM main_marts.mart_daily_ridership").fetchone()[0]
    source_total = con.execute("SELECT COUNT(*) FROM main_intermediate.int_trips_enriched").fetchone()[0]
    assert mart_total == source_total, f"Totals diverge: mart={mart_total}, source={source_total}"


def test_mart_corridor_stats_row_count(con):
    n = con.execute("SELECT COUNT(*) FROM main_marts.mart_corridor_stats").fetchone()[0]
    assert n == 221, f"Expected 221 corridors, got {n}"
