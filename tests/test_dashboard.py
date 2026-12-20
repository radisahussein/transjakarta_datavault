from pathlib import Path

from streamlit.testing.v1 import AppTest

ROOT = Path(__file__).parent.parent


def test_dashboard_renders_unique_riders(con):
    n = con.execute(
        "SELECT COUNT(DISTINCT card_id) FROM main_intermediate.int_trips_enriched"
    ).fetchone()[0]
    at = AppTest.from_file(str(ROOT / "dashboard/app.py"), default_timeout=30).run()
    assert not at.exception
    assert len(at.tabs) == 4
    riders = next(m for m in at.metric if m.label == "Unique riders")
    assert riders.value == f"{n:,}"
