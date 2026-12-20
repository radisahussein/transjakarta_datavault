from pathlib import Path

import duckdb
import pytest


@pytest.fixture(scope="module")
def con():
    return duckdb.connect(str(Path(__file__).parent.parent / "datavault.duckdb"), read_only=True)
