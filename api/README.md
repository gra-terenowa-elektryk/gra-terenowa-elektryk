# API (FastAPI)

Środowisko: [uv](https://docs.astral.sh/uv/). Pakiet `app` w `src/app/` (src-layout).

## Pierwsze uruchomienie

```bash
cd api
uv sync
```

Wymaga Pythona 3.13 (patrz `.python-version`; `uv` może go doinstalować).

## Deweloperskie

```bash
uv run python -m app --reload
uv run pytest -q
uv run python scripts/export_openapi.py
```

Lokalnie: `ADMIN_TOKEN=dev` (domyślne w testach); baza domyślnie SQLite w pliku `db.sqlite3`.