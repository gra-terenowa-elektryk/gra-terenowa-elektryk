# Audyt i naprawy gry terenowej

Data: **2 grudnia 2026**. Wersja wejściowa: `c63b40b` z gałęzi `main`. Zachowano monorepo `api/`, `admin/`, `mobile/`, istniejący charakter wizualny i polski interfejs.

## Raporty z dowodami

- [Backend: integralność danych, bezpieczeństwo, punktacja, migracje i archiwizacja](backend.md).
- [Panel organizatora: obsługa wydarzenia, edytory, dostępność i testy przeglądarkowe](panel.md).
- [Aplikacja drużyny: offline, zdjęcia, sesje, web i ponowne połączenia](mobile.md).
- [Test gry na dwóch emulatorach Androida, w tym praca offline po restarcie](emulatory.md).
- [Integracja: uruchomienie, HTTPS, logi, raporty, kontrast i demonstracja](integracja.md).

Każdy raport opisuje konkretny problem, naprawę, pliki/testy oraz ograniczenia. Źródła platformowe podano w raportach. Same słowa `pass` przy rozłączeniu socketu lub `placeholder` w stylu pola nie oznaczają pseudokodu. Usunięto rzeczywiście nieużywany ekran PlaceholderPage i grafiki szablonu; nie przebudowywano działających elementów tylko z powodu ich nazwy.

## Najważniejsze zmiany użytkowe

Gracz zachowuje postęp i zdjęcia podczas utraty sieci i restartu. Produkcyjna wersja przeglądarkowa ma cache powłoki, lokalny dziennik i IndexedDB. Odrzucone zdjęcie można poprawić także po wcześniejszym zakończeniu. Pominięcie zadania jest dostępne obu rodzajom drużyn po potwierdzeniu miejsca, z jawną karą. Notatka nie znika przed przeczytaniem.

Organizator ma prostszy kreator zadań, ochronę niezapisanych zmian, pełną listę gier i zdjęć, ranking z jednego źródła, powiększanie zdjęć i czytelne błędy. Token pozostaje w pamięci karty. Kopiowanie gry pozwala przygotować nowe wydarzenie bez zmiany treści historycznych rozgrywek. Raport CSV dostarcza rzeczywiste wskaźniki do sprawozdania.

## Powtórzenie kontroli

`node scripts/check.mjs --install` uruchamia pełną kontrolę. Chromium trzeba zainstalować poleceniem `npm run e2e:install` w `admin` i `mobile`. Zmiany generatorów powinny być wcześniej przejrzane i dodane do indeksu/commita; skrypt sprawdza, czy kolejne generowanie daje identyczne wyjście. Polecenia szczegółowe i rzeczywiste wyniki podano w raportach częściowych.

## Do odbioru przed wydarzeniem

Automatyczne testy nie gwarantują znalezienia każdego błędu. Pozostają próba fizycznego telefonu, GPS/aparatu i słabego zasięgu, sprawdzenie trasy i treści przez organizatora oraz test publicznego HTTPS i odtworzenia kopii zapasowej. Nie wdrożono serwera publicznego ani nie poświadczono wymogów konkretnego projektu Erasmus+/umowy z miastem.

Instrukcje: [uruchomienie](../URUCHOMIENIE.md), [sprawozdanie](../SPRAWOZDANIE.md). Raport zawiera ograniczenia świadomie, aby materiał prezentacyjny i rozliczeniowy nie deklarował czynności, których nie wykonano.
