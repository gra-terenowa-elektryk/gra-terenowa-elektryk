# Panel admina (Vite + React)

## Uruchomienie

1. API na `http://127.0.0.1:8000` (`cd api && uv run python -m app --reload`).
2. `npm install` → `npm run dev` (proxy `/api` → API).
3. `VITE_ADMIN_TOKEN` (domyślnie `dev`) — nagłówek Bearer.

## Kontrakt API (Orval)

- `openapi.json` — zrzut schematu FastAPI (`npm run openapi:export` wywołuje `api/scripts/export_openapi.py`).
- `npm run codegen` — regeneruje `src/api/model/*` i `src/api/generated/endpoints.ts`.
- `npm run openapi:sync` — eksport + codegen.
- Wrappery HTTP: `src/api/*.ts` wołają funkcje z `src/api/generated/endpoints.ts` (mutator: `orvalMutator.ts`, kast: `unwrapOrval.ts`).
- Aliasy kompatybilności: `src/api/types.ts` (w tym `ApiError` spoza OpenAPI).

Po zmianie endpointów w API: uruchom `openapi:sync` i dostosuj cienkie wrappery, jeśli potrzeba.

## Testy E2E

`npm run e2e:install` (jednorazowo Chromium), potem `npm run e2e`. Konfiguracja uruchamia API (`sqlite://:memory:`) i `vite` — wymaga Pythona z zależnościami API w PATH.