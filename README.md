# Gra terenowa

Monorepo: **API** (FastAPI), **panel admina** (Vite + React), **aplikacja mobilna** (Expo). Kontrakt REST w `docs/spec/`; OpenAPI w `admin/openapi.json`.

Wspólne reguły agenta Cursor (commity, PR, monorepo): [.cursor/README.md](.cursor/README.md).

## Szybki start

1. **API** — katalog `api/`: [uv](https://docs.astral.sh/uv/) — `uv sync`, `uv run python -m app --reload`. Testy: `uv run pytest -q`. Szczegóły: [api/README.md](api/README.md).
2. **Admin** — `admin/`: `npm ci`, `npm run dev` (proxy na `:8000`). Na localhost w development token `dev`; na produkcji logowanie tokenem organizatora w panelu, bez wbudowywania go w JavaScript.
3. **Gracz: telefon i przeglądarka** — `mobile/`: `npm ci`, ustaw `EXPO_PUBLIC_API_URL`, `npm start` (telefon) lub `npm run web` (przeglądarka).

## Przygotowanie wydarzenia i sprawozdania

- [Uruchomienie, telefon, demonstracja, HTTPS, kopie zapasowe](docs/URUCHOMIENIE.md).
- [Wyniki audytu i zakres weryfikacji](docs/audyt/README.md).
- [Materiały do sprawozdania Erasmus+](docs/SPRAWOZDANIE.md).
- Gra treningowa bez wychodzenia w teren: po uruchomieniu API `python scripts/create_demo.py`.
- Gotowa gra Płocka (5 punktów, 25 pytań z odpowiedziami) do zapisania w bazie: `python scripts/create_plock_demo.py --ensure`; [import gry](docs/GRA_TESTOWA_PLOCK.md), [współrzędne, zadania i warianty tras](docs/BAZA_PUNKTOW_PLOCK.md).
- Raport z lobby: **Pobierz raport CSV** w panelu organizatora; zagregowane dane bez nazw drużyn, zdjęć i GPS.
- Powtarzalne wdrożenie serwerowe: `compose.yaml` i `deploy/`; wymaga własnych domen i sekretu w `.env`.

Pełna kontrola lokalna: `node scripts/check.mjs --install` (Chromium: `cd admin; npm run e2e:install`). Zmiany w kontrakcie wymagają zatwierdzenia wygenerowanych plików przed kontrolą ich aktualności.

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
