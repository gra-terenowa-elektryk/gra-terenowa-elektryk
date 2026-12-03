# Audyt integracji, uruchomienia i raportowania — 2 grudnia 2026

Punkt wyjścia: `c63b40b`. Ten raport uzupełnia [backend](backend.md), [panel](panel.md) i [aplikację drużyny](mobile.md). Przegląd obejmuje rzeczywiste połączenie kontraktu API, generatorów, obu klientów, konfiguracji uruchomienia i materiałów do sprawozdania.

## I-01 — wysokie: brak odcięcia deweloperskiego tokenu na produkcji

API miało domyślne `ADMIN_TOKEN=dev` niezależnie od środowiska. Dodano jawne `APP_ENV` oraz blokadę startu produkcji bez tokenu co najmniej 32-znakowego, bez skrajnych spacji. Nieznana nazwa środowiska jest błędem konfiguracji. Wartość należy wygenerować losowo; sama długość nie dowodzi jakości sekretu. Panel pobiera token przy logowaniu, a nie z publicznego bundla. CORS wymaga jawnej listy originów i nie korzysta z cookies/credentials.

Dowody: [config.py](../../api/src/app/config.py), [test_deployment.py](../../api/tests/test_deployment.py), [logowanie panelu](../../admin/src/components/AdminAccess.tsx). Lokalne originy obejmują także produkcyjny podgląd gracza na porcie 4174; bez niego test klienta z kontrolowanym API nie wykryłby blokady CORS rzeczywistego serwera.

## I-02 — wysokie: duże żądanie i wolne przesyłanie blokowałyby SQLite

Ograniczenie samego pliku zdjęcia nie chroniło dużego JSON ani żądania bez Content-Length. Transakcja uruchamiana przed parsowaniem body mogła też trzymać blokadę SQLite podczas czekania na sieć telefonu. Dodano ograniczony bufor ASGI przed routingiem i transakcją. Rozmiar deklarowany oraz faktycznie odebrany są sprawdzane; przekroczenie 9 MiB daje 413. Zdjęcie ma niezależny niższy limit 8 MiB i kontrolę dekodera.

Dowody: [middleware.py](../../api/src/app/middleware.py), [test_request_limits.py](../../api/tests/test_request_limits.py), [file_store.py](../../api/src/app/services/file_store.py). Caddy dodatkowo odcina żądania ponad 9 MB na brzegu. Nie wykonano testu obciążeniowego dużą liczbą równoległych wolnych klientów; limit nie zastępuje ochrony infrastruktury.

## I-03 — wysokie: query WebSocket w logach

Tokeny w query są częścią obecnego kontraktu WebSocket. Oprócz usunięcia tokenów z URL zdjęć dodano filtr logów uvicorn dla `access_token` i `admin_token`, także w argumentach formatowanego komunikatu. Globalny formatter Caddy filtruje oba parametry w `request>uri` i `uri`, usuwa Authorization/Cookie; brak access log sam w sobie nie wystarczałby, bo błąd reverse proxy również może zawierać obiekt żądania.

Dowody: [log_filters.py](../../api/src/app/log_filters.py), [__main__.py](../../api/src/app/__main__.py), [test filtra](../../api/tests/test_request_limits.py), [Caddyfile](../../deploy/Caddyfile). Konfiguracja została zaakceptowana przez natywny `caddy validate` 2.11.9. Nie potwierdzono całego wdrożenia ani zachowania logów rzeczywistego hostingu; przy uruchamianiu API inną komendą niż `python -m app` należy zachować filtr logowania.

## I-04 — średnie: brak materiału ilościowego do sprawozdania

Dodano autoryzowane `/lobbies/{id}/report` i `/report.csv`. Eksport wykorzystuje spójny odczyt bazy, metrykę lobby, listę drużyn w JSON oraz w CSV tabelę wierszy na drużynę (bez tokenów, zdjęć i GPS). CSV ma separator średnikowy, UTF-8 BOM oraz ochronę wartości zaczynających się od znaków formuły arkusza, także po białych znakach. Raport obejmuje próby, nie liczbę osób ani unikalnych zadań. Wynik może ulec zmianie po synchronizacji offline/ocenie zdjęć; plik zawiera czas i uwagi o zakresie.

Dowody: [reports.py](../../api/src/app/routers/reports.py), [test_reports.py](../../api/tests/test_reports.py), [SPRAWOZDANIE.md](../SPRAWOZDANIE.md). Test niezerowych wskaźników kończy prawdziwą trasę w izolowanym API. Zamrożenie treści po rozpoczęciu gry i kopiowanie do nowego szkicu chronią metrykę historycznego wydarzenia.

## I-05 — średnie: brak powtarzalnej demonstracji

Dodano skrypt tworzący oddzielną kompletną grę szkoleniową, trzy stacje i lobby. Stacje są ćwiczeniem przy stanowisku, nie udawaną trasą turystyczną z fikcyjną historią Płocka. Skrypt nie uruchamia się automatycznie, nie nadpisuje istniejących gier; zapis zdalny wymaga jawnej flagi i HTTPS. Token pochodzi ze środowiska, nie z argumentu ani URL. Błąd nie kasuje już utworzonego szkicu.

Dowody: [create_demo.py](../../scripts/create_demo.py), [test_demo.py](../../api/tests/test_demo.py). Test podmienia tylko transport urllib na TestClient; wszystkie endpointy, publikacja, dołączenie, trzy stacje, wynik 30 punktów i raport wykonują się na rzeczywistym API i bazie testowej.

## I-06 — średnie: kontrast tekstów pomocniczych

`forest-muted` z opacity 0,72 na powierzchniach oat dawał około 3,88–4,15:1. Zwiększono alpha do 0,8 w obu klientach; najniższy sprawdzony kontrast wynosi ponad 4,5:1. Oprócz ciemniejszego przycisku primary dodano test czytający rzeczywiste tokeny CSS/TypeScript, obliczający luminancję i uwzględniający kompozycję alpha. Test nie jest pełnym audytem wszystkich stanów, map ani czytnika ekranu.

Dowody: [test-contrast.mjs](../../scripts/test-contrast.mjs), [tokens panelu](../../admin/src/styles/tokens.css), [tokens gracza](../../mobile/src/theme/tokens.ts), [spec UI](../spec/06-wytyczne-ui.md).

## I-07 — średnie: konfiguracja, migracje i kontrola wydania

Minimalne wymaganie Tortoise 0.21 nie odpowiadało używanym natywnym migracjom. Wymaganie podniesiono do 1.1.9 i ograniczono wersję główną; lockfile pozostaje źródłem konkretnych wersji. Dodano brakujące python-multipart i Pillow. Domyślne zdjęcia trafiają do ignorowanego `api/uploads`, z zachowaniem istniejącego starszego katalogu, jeśli już był używany. Sekrety, bazy, test-results i cache nie trafiają do repo.

Jeden skrypt uruchamia API, generatory, testy kontrastu, lint, buildy i E2E obu klientów. CI wykonuje ten sam zakres kontroli oraz zachowuje diagnostykę po błędzie. Dodano Dockerfile API/web, Compose, wolumen danych i konfigurację HTTPS. Eksport web w obrazie obejmuje service worker — nie pominięto kroku postprocessingu. Dokumentacja opisuje kopię i odtworzenie danych, jeden worker API oraz próbę terenową.

Dowody: [pyproject](../../api/pyproject.toml), [check.mjs](../../scripts/check.mjs), [CI](../../.github/workflows/ci.yml), [compose.yaml](../../compose.yaml), [URUCHOMIENIE.md](../URUCHOMIENIE.md).

## Granice weryfikacji

- Nie uruchomiono Dockera: sprawdzono strukturę YAML Compose i natywny parser/provisioning konfiguracji Caddy. Nie potwierdzono budowy obrazów, wydania certyfikatów, DNS ani publicznego hostingu.
- Nie wykonano testów na fizycznym iOS/Androidzie, audytu formalnej zgodności ani wizji lokalnej trasy. Testy Chromium i Expo-doctor nie zastępują tych czynności.
- System pozostaje edukacyjną grą offline, a nie zabezpieczeniem przed odczytaniem klucza odpowiedzi przez uczestnika. Nie zmieniono tego świadomego założenia specyfikacji.
- Dane starej wersji, których nigdy nie zapisywano, nie mogą zostać odtworzone wstecz. Migracja zachowuje stare rekordy i nie resetuje bazy.

## Źródła

- [Caddy — global options/log](https://caddyserver.com/docs/caddyfile/options#log), [filtry formatu i query](https://caddyserver.com/docs/caddyfile/directives/log#filter), odczyt 2026-12-02; walidator 2.11.9.
- [Kod Caddy: obsługa żądania i logger błędów](https://github.com/caddyserver/caddy/blob/master/modules/caddyhttp/server.go), odczyt 2026-12-02.
- [WCAG 2.2 — minimalny kontrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), odczyt 2026-12-02; liczby obliczono lokalnym testem na tokenach projektu.
- Pozostałe źródła platformowe i szczegóły implementacji wskazano w raportach częściowych. Wymagań konkretnej umowy Erasmus+/miasta nie domniemywano.
