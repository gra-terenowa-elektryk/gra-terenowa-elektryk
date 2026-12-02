# Gra terenowa

Monorepo: **API** (FastAPI), **panel admina** (Vite + React), **aplikacja mobilna** (Expo). Kontrakt REST w `docs/spec/`; OpenAPI w `admin/openapi.json`.

Wspólne reguły agenta Cursor (commity, PR, monorepo): [.cursor/README.md](.cursor/README.md).

## Szybki start

1. **API** — katalog `api/`: [uv](https://docs.astral.sh/uv/) — `uv sync`, `uv run python -m app --reload`. Testy: `uv run pytest -q`. Szczegóły: [api/README.md](api/README.md).
2. **Admin** — `admin/`: `npm install`, `npm run dev` (proxy na `:8000`). Token: `VITE_ADMIN_TOKEN=dev`.
3. **Mobile** — `mobile/`: `npm install`, ustaw `EXPO_PUBLIC_API_URL`, `npm start`.

## Kontrakt OpenAPI i Orval

Po zmianie endpointów lub schematów w API:

```bash
cd admin && npm run openapi:sync
cd ../mobile && npm run openapi:sync
```

- Admin: `src/api/model/`, `src/api/generated/endpoints.ts`; cienkie wrappery w `src/api/*.ts`.
- Mobile (tag `teams`): `src/api/model/`, `src/api/generated/teams.ts`.

Eksport schematu: `cd api && uv run python scripts/export_openapi.py`.

## CI lokalnie (jak na GitHub Actions)

```bash
cd api && uv sync --frozen && uv run python scripts/export_openapi.py
git diff --exit-code admin/openapi.json
cd admin && npm ci && npm run openapi:sync && npm run build
cd ../mobile && npm ci && npm run codegen && npx tsc --noEmit
```

Sprawdź, czy po `openapi:sync` nie ma niezacommitowanych plików w `admin/src/api/model`, `admin/src/api/generated`, `mobile/src/api/model`, `mobile/src/api/generated`.