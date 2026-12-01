import os

os.environ.setdefault("DATABASE_URL", "sqlite://:memory:")
os.environ.setdefault("ADMIN_TOKEN", "dev")

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client() -> TestClient:
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client