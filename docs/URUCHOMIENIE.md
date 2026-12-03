# Uruchomienie i utrzymanie

## Lokalna praca na komputerze

Wymagane: Git, Node.js 22 lub nowszy zgodny z Expo SDK 58, npm oraz uv. Wersję Pythona 3.13 wybiera `api/.python-version`; `uv sync --frozen` pobiera brakujący interpreter i instaluje wersje z lockfile.

Otwórz trzy terminale w katalogu projektu:

```powershell
cd api
uv sync --frozen
uv run python -m app --reload
```

```powershell
cd admin
npm ci
npm run dev
```

```powershell
cd mobile
npm ci
npm run web
```

Panel: `http://localhost:5173`. Gracz w przeglądarce: adres wypisany przez Expo (zwykle `http://localhost:8081`). W trybie deweloperskim na localhost panel korzysta z tokenu `dev`; wersja produkcyjna wymaga podania tokenu organizatora. Nie zapisuj tokenu w zmiennej `VITE_*` — takie wartości trafiają do publicznego JavaScriptu.

Konfiguracja API: skopiuj `api/.env.example` do `api/.env`, a następnie uruchom `uv run --env-file .env python -m app`. Sam plik `.env` nie jest automatycznie wczytywany przez `python -m app`.

### Gdy health działa, a endpointy gry zwracają 404

Sprawdź tożsamość serwera: `(Invoke-RestMethod http://127.0.0.1:8000/openapi.json).info.title` musi zwrócić **Gra terenowa**. Samo `/health` nie rozróżnia aplikacji. Na Windows inny projekt nasłuchujący na `127.0.0.1:8000` może przejmować ruch, nawet gdy proces gry uruchomiono na `0.0.0.0:8000`. Procesy sprawdzisz przez `Get-NetTCPConnection -LocalPort 8000 -State Listen` i `Get-CimInstance Win32_Process`.

Jeżeli port jest zajęty, użyj osobnego portu i ustaw ten sam port we wszystkich klientach. Przykład zweryfikowany z emulatorami Androida:

```powershell
# Terminal API, katalog api
uv run python -m app --host 127.0.0.1 --port 8010

# Osobny terminal panelu, katalog admin
$env:VITE_API_PROXY_TARGET = "http://127.0.0.1:8010"
npm run dev

# Osobny terminal aplikacji, katalog mobile
$env:EXPO_PUBLIC_API_URL = "http://10.0.2.2:8010/api/v1"
npm start -- --port 8082 --localhost

# Katalog główny repozytorium
python scripts/create_plock_demo.py --api-url http://127.0.0.1:8010/api/v1
```

Adres aplikacji można też zapisać w ignorowanym `mobile/.env.local`. Przy już zainstalowanym buildzie debug otwórz menu React Native (`adb shell input keyevent 82`), wybierz **Change Bundle Location** i ustaw `10.0.2.2:8082`. Adres Metro (8082) i adres API (8010) pełnią różne role. Przy teście restartu bez sieci użyj Metro przez USB: `adb reverse tcp:8082 tcp:8082` i lokalizacji bundla `localhost:8082`; API pozostaje pod `10.0.2.2:8010`.

Test `api/tests/test_live_server.py` uruchamia osobny proces uvicorn na wolnym porcie, czeka na właściwy OpenAPI, a następnie tworzy i odczytuje grę przez prawdziwe HTTP oraz nową bazę SQLite.

## Telefon fizyczny

W `mobile/.env` ustaw `EXPO_PUBLIC_API_URL=http://ADRES_LAN_KOMPUTERA:8000/api/v1`. Telefon i komputer muszą widzieć się w sieci. API uruchom z `--host 0.0.0.0`; zezwól na ten port wyłącznie w zaufanej sieci testowej. Emulator Android używa `http://10.0.2.2:8000/api/v1`.

`npm start` uruchamia Expo. Moduły natywne muszą odpowiadać SDK 58; do instalacji używaj `npx expo install`. Expo Go obsługuje tylko dołączone do niego moduły. iOS/Android oraz uprawnienia aparatu i lokalizacji trzeba dodatkowo sprawdzić na rzeczywistym urządzeniu.

Lokalizacja i aparat w przeglądarce wymagają bezpiecznego kontekstu (HTTPS, z wyjątkiem localhost). Zwykły adres HTTP komputera w LAN nie zastępuje produkcyjnego HTTPS. Offline rozgrywka wymaga wcześniejszego pobrania trasy. Produkcyjny `npm run build:web` dodaje wersjonowany service worker, który zapisuje powłokę i fonty, umożliwiając ponowne załadowanie gry bez sieci po pierwszej poprawnej instalacji cache. Nie cache’uje odpowiedzi API, tokenów ani zdjęć z serwera. Dane odpowiedzi i lokalnych zdjęć są przechowywane osobno na urządzeniu. Nie usuwaj danych witryny ani nie korzystaj z trybu prywatnego podczas gry; przeglądarka może samodzielnie usunąć dane przy braku miejsca. Serwer deweloperski Expo nie zastępuje testu produkcyjnego eksportu z service workerem.

## Demonstracja bez wychodzenia w teren

Po uruchomieniu API:

```powershell
python scripts/create_demo.py
```

Skrypt tworzy **nową, osobną** grę szkoleniową z trzema stacjami i wypisuje kod poczekalni. Nie podaje fikcyjnych informacji o historii Płocka ani nie udaje rzeczywistej trasy turystycznej. Dołącz jako mieszkaniec, rozpocznij lobby w panelu, pobierz trasę, przećwicz wyłączenie i włączenie sieci, zakończ grę i pobierz raport. Każde uruchomienie skryptu dodaje nową prezentację; nie modyfikuje wcześniejszych gier. Zapis na zdalnym API wymaga `--allow-remote` i HTTPS.

## Testowa trasa z punktami Płocka

Katalog [10 punktów i wariantów tras](BAZA_PUNKTOW_PLOCK.md) zawiera pełniejszą propozycję dla organizatora. Skrypt tworzy osobną, opublikowaną grę z pięcioma lokalizacjami i 25 pytaniami opartymi na stronach miejskich. Wykorzystuje odpowiedzi tekstowe, jeden wybór i wiele odpowiedzi.

```powershell
python scripts/create_plock_demo.py
```

Uruchom API i panel organizatora, wykonaj skrypt, a następnie rozpocznij utworzone lobby w panelu. Kod wydrukowany przez skrypt wpisz na ekranie dołączania gracza. Każde uruchomienie dodaje nową grę i lobby. Domyślnie zapis jest dozwolony wyłącznie na lokalnym API; zdalny serwer wymaga `--allow-remote`, HTTPS i `ADMIN_TOKEN`.

### Android Emulator

Uruchom API na porcie 8000, a przed kompilacją aplikacji ustaw adres API dostępny z emulatora:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://10.0.2.2:8000/api/v1"
cd mobile
npx expo run:android
```

W emulatorze otwórz **Extended controls → Location**, ustaw współrzędne bieżącego punktu z katalogu i zastosuj położenie. W grze potwierdź punkt nazwą albo GPS. Do telefonu fizycznego ustaw adres LAN komputera zamiast `10.0.2.2`; API musi wtedy nasłuchiwać na `0.0.0.0` w zaufanej sieci testowej.

Powtarzalna próba natywnego interfejsu (wymaga zainstalowanej aplikacji z właściwym adresem API i ekranu dołączania):

```powershell
# Id gry wypisuje create_plock_demo.py; test dodaje nowe lobby.
uv run scripts/test_android_emulator.py --game-id ID_GRY --serial emulator-5554
uv run scripts/test_android_emulator.py --game-id ID_GRY --serial emulator-5556 --offline
```

Skrypt pobiera zależność testową UIAutomator2 przez metadane uv, obsługuje polskie znaki i naciska przyciski natywnej aplikacji. Przechodzi pięć potwierdzeń GPS i 25 pytań, a na końcu porównuje 150 pkt na ekranie z wynikiem serwera. `--offline` dodatkowo wyłącza Wi-Fi i dane komórkowe, zapisuje odpowiedź, wymusza zamknięcie aplikacji i sprawdza wznowienie przed przywróceniem sieci. Przy buildzie debug Metro musi wtedy działać przez `adb reverse` i `localhost`, opisane powyżej. Skrypt używa wyłącznie lokalnego API i urządzeń `emulator-*`; zapisuje wynik JSON oraz zrzuty ekranu w ignorowanym `.cache/emulator/`. `--resume` kontynuuje przerwaną próbę z tej samej sesji. Testy emulatorów uruchamiaj po generatorach OpenAPI: czyszczenie katalogów Orval w trakcie pracy Metro może unieważnić załadowany bundle.

### Przeglądarka

Uruchom `npm run web` w `mobile` i użyj narzędzi deweloperskich: trybu urządzenia, **Sensors → Location** do symulacji GPS oraz **Network → Offline** do sprawdzenia wcześniej pobranej gry. Produkcyjny cache offline sprawdź po `npm run build:web` i `npm run preview:web`, po pierwszym załadowaniu aplikacji online.

## Serwer HTTPS — Docker Compose

Konfiguracja znajduje się w `compose.yaml`, `api/Dockerfile` oraz `deploy/`. Wymaga Dockera z Compose, dwóch różnych domen wskazujących publiczny serwer, dostępnych portów 80/443 i możliwości wystawienia certyfikatów przez Caddy.

1. Skopiuj korzeniowy `.env.example` do `.env`.
2. Ustaw `ADMIN_DOMAIN`, `PLAYER_DOMAIN` i losowy `ADMIN_TOKEN` (co najmniej 32 znaki). Możesz wygenerować go poleceniem `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
3. Uruchom `docker compose config`, następnie `docker compose up -d --build`.
4. Sprawdź `docker compose ps`, `/health`, logowanie organizatora i dołączenie testowej drużyny z telefonu przez HTTPS.

API nie wystawia portu 8000 na zewnątrz. Caddy obsługuje HTTPS, WebSocket i limit żądania 9 MB; zdjęcia dodatkowo przechodzą własną walidację w API. Panel i gracz korzystają z API pod własną domeną. `APP_ENV=production` blokuje start bez odpowiedniego tokenu. Token organizatora **nie trafia do obrazu frontendu**.

Wolumen `game_data` przechowuje bazę SQLite i zdjęcia. **Nie używaj `docker compose down -v` na działającej grze** — usuwa dane. Aktualizacja: najpierw kopia zapasowa, potem `docker compose up -d --build`; migracje uruchamia API przy starcie. Obecny transport zdarzeń WebSocket jest pamięciowy: uruchamiaj jedną instancję/jeden worker API. Skalowanie wymaga wspólnego brokera zdarzeń i zweryfikowania bazy; nie ustawiaj wielu workerów w ciemno.

Konfigurację Caddy sprawdzono natywnym walidatorem 2.11.9. Globalny filtr logów maskuje tokeny query WebSocket również w konfiguracji logów błędów proxy. Konfiguracja kontenerów nie oznacza, że serwer został już wdrożony. Bez uruchomionego Dockera nie da się zweryfikować obrazu, DNS ani wystawienia certyfikatów.

## Kopie zapasowe i sprzątanie

Przed wydarzeniem i po nim wykonuj kopię bazy **wraz ze zdjęciami**. Najprostszy spójny wariant to zatrzymanie API na czas kopiowania wolumenu. Przy kopii działającego SQLite używaj mechanizmu backupu SQLite, zamiast kopiowania samego pliku bazy z pominięciem WAL. Przećwicz odtworzenie kopii na oddzielnej instalacji przed grą.

Po rozpoczęciu dowolnej trasy bez potwierdzenia forku treść nie zmienia się na oryginale (`409 game_archived`). Przy zapisie zmian panel pyta o potwierdzenie: oryginał trafia do **Archiwum** na liście gier, a edytowalna kopia powstaje jako nowy szkic. **Utwórz kopię gry** w kreatorze nadal działa bez archiwizacji. Nie kasuj danych przed pobraniem raportu i rozliczeniem oczekujących zdjęć/synchronizacji offline. Przechowywanie, dostęp i termin usunięcia materiałów uczestników ustala organizator. Aplikacja nie zastępuje ewidencji zgód, listy obecności ani dokumentacji projektu.

## Pełna kontrola przed wydarzeniem

```powershell
node scripts/check.mjs --install
```

Przy pierwszym uruchomieniu doinstaluj Chromium w obu częściach: `cd admin; npm run e2e:install`, następnie analogicznie w `mobile`. Kontrola obejmuje API, aktualność OpenAPI/klientów, kontrast tokenów, lint, build panelu, E2E obu interfejsów, testy logiki mobilnej, TypeScript i eksport web. Mobilne E2E używa kontrolowanego API dla utraty zasięgu, restartu i synchronizacji; nie zastępuje próby kilku prawdziwych urządzeń z serwerem. `--skip-e2e` jest wyłącznie jawną opcją pomocniczą.

Następnie przeprowadź próbę terenową: GPS/aparat, odmowa uprawnień, słaby zasięg, restart telefonu, powtórna wysyłka zdjęcia, wznowienie gry i porównanie wyniku lokalnego z oficjalnym. Testy automatyczne nie potwierdzają jakości sygnału, bezpieczeństwa trasy ani poprawności treści historycznych.
