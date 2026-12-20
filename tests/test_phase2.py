def test_stg_stops_row_count(con):
    n = con.execute("SELECT COUNT(*) FROM main_staging.stg_stops").fetchone()[0]
    assert n == 5250, f"Expected 5250 stops, got {n}"


def test_stg_corridors_row_count(con):
    n = con.execute("SELECT COUNT(*) FROM main_staging.stg_corridors").fetchone()[0]
    assert n == 221, f"Expected 221 corridors, got {n}"
