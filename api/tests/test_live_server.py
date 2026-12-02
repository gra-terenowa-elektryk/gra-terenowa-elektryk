"""Sprawdza rzeczywisty proces HTTP, poza transportem TestClient."""

import json
import os
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import Request, urlopen


def test_uvicorn_loads_game_routes_and_migrates_database(tmp_path):
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    env = {
        **os.environ,
        "APP_ENV": "test",
        "ADMIN_TOKEN": "dev",
        "DATABASE_URL": "sqlite://" + (tmp_path / "live.sqlite3").as_posix(),
        "UPLOAD_DIR": str(tmp_path / "uploads"),
    }
    base = f"http://127.0.0.1:{port}"
    with (tmp_path / "server.log").open("w+", encoding="utf-8") as log:
        server = subprocess.Popen(
            [sys.executable, "-m", "app", "--host", "127.0.0.1", "--port", str(port)],
            env=env, stdout=log, stderr=log,
        )
        try:
            deadline = time.monotonic() + 20
            while True:
                assert server.poll() is None, "Proces API zakończył się przed gotowością"
                try:
                    with urlopen(base + "/openapi.json", timeout=1) as response:
                        schema = json.load(response)
                    break
                except (URLError, TimeoutError):
                    assert time.monotonic() < deadline, "API nie wystartowało w 20 sekund"
                    time.sleep(0.1)
            assert schema["info"]["title"] == "Gra terenowa"
            assert "/api/v1/teams/join" in schema["paths"]
            headers = {"Authorization": "Bearer dev", "Content-Type": "application/json"}
            request = Request(
                base + "/api/v1/games", method="POST", headers=headers,
                data=json.dumps({"title": "Próba serwera HTTP"}).encode(),
            )
            with urlopen(request, timeout=5) as response:
                assert response.status == 201
                game = json.load(response)
            with urlopen(Request(base + "/api/v1/games", headers=headers), timeout=5) as response:
                assert game["id"] in {row["id"] for row in json.load(response)["data"]}
        finally:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=5)
