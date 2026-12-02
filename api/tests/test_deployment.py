import os
import subprocess
import sys

import pytest


@pytest.mark.parametrize("token", ["", "dev", "krótki", " " + "a" * 32])
def test_production_rejects_missing_or_weak_admin_token(token):
    env = {**os.environ, "APP_ENV": "production", "ADMIN_TOKEN": token}
    result = subprocess.run([sys.executable, "-c", "import app.config"], env=env, capture_output=True, text=True)
    assert result.returncode != 0
    assert "ADMIN_TOKEN" in result.stderr


def test_production_accepts_external_secret():
    env = {**os.environ, "APP_ENV": "production", "ADMIN_TOKEN": "x" * 40}
    result = subprocess.run([sys.executable, "-c", "import app.config"], env=env, capture_output=True)
    assert result.returncode == 0


def test_health_and_api_responses_are_not_cached(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert client.get("/api/v1/games").headers["referrer-policy"] == "no-referrer"


def test_local_production_web_preview_has_explicit_cors_permission(client):
    response = client.options("/api/v1/teams/join", headers={
        "Origin": "http://127.0.0.1:4174", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Authorization, Content-Type",
    })
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:4174"
    assert "access-control-allow-credentials" not in response.headers
