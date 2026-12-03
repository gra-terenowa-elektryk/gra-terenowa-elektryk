import os

# A developer's DATABASE_URL may point at a live game. Unit/integration tests
# must never inherit it and create or modify real submissions.
os.environ["DATABASE_URL"] = "sqlite://:memory:"
os.environ["ADMIN_TOKEN"] = "dev"
os.environ["APP_ENV"] = "test"

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client() -> TestClient:
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


