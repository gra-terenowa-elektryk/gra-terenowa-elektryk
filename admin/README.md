# Panel admina (Vite + React)

## Uruchomienie

1. API na `http://127.0.0.1:8000` (`cd api && uv run python -m app --reload`).
2. `npm install` → `npm run dev` (proxy `/api` → API).
3. Vite na `localhost`/`127.0.0.1` używa tokenu `dev` wyłącznie w trybie deweloperskim. W produkcji i przy wejściu z telefonu wpisz token organizatora na ekranie dostępu. Musi odpowiadać `ADMIN_TOKEN` API.

## Dostęp organizatora

Token pozostaje w pamięci bieżącej karty, wygasa po odświeżeniu/wylogowaniu i jest wysyłany nagłówkiem Bearer. Nie ustawiaj `VITE_ADMIN_TOKEN`: zmienne `VITE_*` są publiczną częścią aplikacji. Zdjęcia i raport CSV są pobierane z Bearer przez `fetch`, bez tokenów w adresach. WebSocket ze względu na kontrakt API nadal używa tokenu query: wymagane HTTPS/WSS i maskowanie parametrów zapytań w logach proxy.

Panel zapewnia paginację gier, kreator wszystkich sześciu typów zadań, kod/QR lobby, oficjalny ranking z serwera, kolejkę ocen zdjęć i zbiorczy raport CSV do sprawozdania. Na telefonie tabela drużyn przewija się poziomo; pozostałe formularze składają się w jedną kolumnę.

## Sprawdzenie

`npm run lint`, `npm run build`, `npm run e2e`. Testy przeglądarkowe uruchamiają API na osobnym porcie `8765` i bazie SQLite w pamięci. Nie uruchamiaj jednocześnie `uv sync` z inną wersją Pythona w tym samym `api/.venv`.

## Kontrakt API (Orval)

- `openapi.json` — zrzut schematu FastAPI (`npm run openapi:export` wywołuje `api/scripts/export_openapi.py`).
- `npm run codegen` — regeneruje `src/api/model/*` i `src/api/generated/endpoints.ts`.
- `npm run openapi:sync` — eksport + codegen.
- Wrappery HTTP: `src/api/*.ts` wołają funkcje z `src/api/generated/endpoints.ts` (mutator: `orvalMutator.ts`, kast: `unwrapOrval.ts`).
- Aliasy kompatybilności: `src/api/types.ts` (w tym `ApiError` spoza OpenAPI).

Po zmianie endpointów w API: uruchom `openapi:sync` i dostosuj cienkie wrappery, jeśli potrzeba.

## Testy E2E

`npm run e2e:install` (jednorazowo Chromium), potem `npm run e2e`. Konfiguracja uruchamia API (`sqlite://:memory:`) i `vite` — wymaga Pythona z zależnościami API w PATH.
