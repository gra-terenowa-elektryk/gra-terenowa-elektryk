# Gra terenowa — aplikacja drużyny

Aplikacja Expo na Androida i iOS oraz wersja przeglądarkowa na telefon i komputer. Jedno urządzenie przechowuje sesję jednej drużyny.

## Uruchomienie

1. Uruchom API według `../api/README.md`.
2. Skopiuj `.env.example` do `.env` i ustaw `EXPO_PUBLIC_API_URL` na pełny adres zakończony `/api/v1`.
3. Uruchom `npm ci`, następnie `npm start` (Expo) albo `npm run web` (przeglądarka).

Na emulatorze Androida adresem komputera jest zwykle `http://10.0.2.2:8000/api/v1`. Na fizycznym telefonie podaj adres LAN komputera lub produkcyjny adres HTTPS. `127.0.0.1` na telefonie oznacza sam telefon. API musi nasłuchiwać na interfejsie dostępnym z sieci i zezwalać na właściwy origin CORS. Ustawienie adresu API jest częścią konfiguracji kompilacji — po zmianie przebuduj web.

Przeglądarki wymagają HTTPS (lub localhost) do aparatu, GPS i service workera. Zwykły adres HTTP w sieci LAN nie zapewni wszystkich tych funkcji. Na telefonie z Expo Go użyj projektu zgodnego z Expo SDK 58. Po dodaniu natywnych modułów niedostępnych w Expo Go potrzebny jest development build.

## Gra i działanie offline

- Dołączenie, poczekalnia, start i pobranie trasy wymagają dostępu do API.
- Po zapisaniu trasy wskazówki, zadania, zdjęcia i postęp działają lokalnie. Najpierw zapisywany jest wpis skrzynki, następnie odtwarzany jest widok i wynik.
- Synchronizacja wraca po odzyskaniu połączenia i okresowo sprawdza serwer. Przerwana wysyłka wraca po restarcie do `pending`, zachowując UUID dla idempotencji.
- Na urządzeniu natywnym token trafia do SecureStore, zdjęcia do katalogu dokumentów. W przeglądarce token i dziennik są w magazynie tej witryny, a pliki zdjęć w IndexedDB. Magazyn przeglądarki nie jest odpowiednikiem SecureStore: używaj zaufanego urządzenia i HTTPS. Nie czyść danych witryny przed wysyłką i oceną zdjęć.
- Zdjęcie może mieć maksymalnie 8 MB. PNG, JPEG i WebP są weryfikowane przez serwer. Nie ma gwarancji dostępności aparatu/skanera QR w każdej przeglądarce; kod można wpisać ręcznie, a galerię udostępnia autor zadania.
- Odrzucone zdjęcie otwiera możliwość poprawy, także po wcześniejszym oficjalnym zakończeniu. Pozostaw sesję aktywną, dopóki organizator nie oceni zdjęć. Przycisk nowej gry jest wtedy zablokowany.
- Wynik lokalny jest orientacyjny. Wynik po zakończeniu pochodzi z serwera; miejsce może zmienić się po ocenie zdjęć i ukończeniu gry przez inne drużyny.

## Wersja produkcyjna web

```sh
npm run build:web
npm run preview:web
```

`build:web` tworzy `dist/` oraz wersjonowany service worker. Podgląd działa na `http://127.0.0.1:4174`; `PORT` pozwala zmienić port. Na serwerze publikuj komplet `dist/` pod jednym originem przez HTTPS. Nie ustawiaj długiego cache dla `index.html` ani `service-worker.js`.

Service worker zapamiętuje wyłącznie publiczną powłokę aplikacji i jej zasoby. Nie zapisuje odpowiedzi API, tokenów, żądań autoryzowanych ani przesłanych zdjęć w Cache Storage. Po pierwszym pomyślnym uruchomieniu produkcyjnej wersji, instalacji service workera i pobraniu trasy można odświeżyć stronę offline. Tryb deweloperski `expo start --web` nie instaluje tej powłoki offline. Pierwszego wejścia na nieodwiedzoną wcześniej stronę nie można wykonać bez sieci.

Przeglądarka/system może usunąć dane witryny przy braku miejsca. Nie używaj trybu prywatnego do długiej gry i nie przełączaj originu podczas rozgrywki. Aplikacja nie pobiera map ani nawigacji zakręt po zakręcie offline; otwiera zewnętrzną aplikację map.

## Weryfikacja

```sh
npm test
npm run typecheck
npm run lint
npx expo-doctor
npm audit --omit=dev
npm run build:web
npm run e2e:install
npm run e2e
```

Testy jednostkowe obejmują kolejkę, odtwarzanie postępu, punktację, ocenianie odpowiedzi i kody dołączenia. Playwright uruchamia produkcyjny eksport na porcie 4174 w profilach telefonu i komputera; odpowiedzi API w tych testach są kontrolowane. Testuje utratę sieci, odświeżenie offline, zdjęcie z pliku, IndexedDB, synchronizację, wynik i poprawę odrzuconego zdjęcia. To nie zastępuje terenowego testu GPS, aparatu i zainstalowanych aplikacji na fizycznym Androidzie oraz iPhonie.

## Kontrakt API

`npm run openapi:sync` eksportuje schemat API i regeneruje klienta Orval. Zmiany wygenerowanych modeli wprowadzaj przez backend i generator, nie ręcznie. Ręczne wrappery pozostają w `src/api/`.

## Źródła

- [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/)
- [Uruchamianie i publikowanie web](https://docs.expo.dev/workflow/web/)
- [SecureStore — platformy i ograniczenia](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)
- [ImagePicker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/)
- [Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/)
