# Materiały do sprawozdania z gry i projektu Erasmus+

Ten dokument pomaga zebrać dowody z rzeczywistego wydarzenia. Nie poświadcza realizacji projektu ani spełnienia wymogów konkretnego naboru lub umowy z Urzędem Miasta Płocka. Aktualny wzór sprawozdania i wymagane załączniki należy odczytać z właściwej umowy.

## Co aplikacja potrafi wykazać

W panelu otwórz lobby i wybierz **Pobierz raport CSV**. Odpowiada mu chroniony endpoint `GET /api/v1/lobbies/{id}/report.csv`; JSON jest pod `/report`. Plik zawiera czas eksportu UTC, tytuł i identyfikator rozgrywki, status, czas startu/zamknięcia, liczbę punktów gry, drużyn, ukończeń, odkryć, podpowiedzi i prób zadań oraz zdjęć oczekujących na ocenę.

Eksport nie zawiera nazw drużyn, tokenów, zdjęć ani współrzędnych. W małej grupie nawet dane zbiorcze mogą wymagać ostrożnego udostępniania. Liczba drużyn **nie oznacza** liczby osób. Liczba prób odpowiedzi **nie oznacza** liczby unikalnych zadań. Raport pokazuje stan serwera: po późnej synchronizacji offline lub ocenie zdjęć trzeba pobrać go ponownie. Zamknięcie lobby nie oznacza ukończenia przez wszystkie drużyny.

## Dowody do zebrania przez organizatora

- Metryka wydarzenia: rzeczywista nazwa, data, miejsce, organizatorzy, partnerzy i numer projektu/umowy.
- Liczba osób i sposób jej ustalenia: osobna lista obecności, bez zastępowania jej liczbą urządzeń.
- Program i trasa: zatwierdzona mapa, zadania, dostępność, plan opieki i źródła treści historycznych.
- Dowody działania aplikacji: eksport końcowy CSV, zrzuty ekranu bez tokenów/danych identyfikujących, numer wersji lub hash commita.
- Rezultaty edukacyjne: rzeczywiste obserwacje, dobrowolna ankieta uczestników, przykłady współpracy i poznania lokalnego dziedzictwa.
- Wskaźniki dostępności: napotkane bariery i zastosowane rozwiązania, zamiast deklaracji pełnej dostępności bez pomiaru.
- Promocja i dokumentacja fotograficzna: zgodnie z uzyskanymi zgodami i zasadami projektu; nie publikuj prywatnych zdjęć z kolejki zadań automatycznie.
- Koszty i załączniki finansowe: osobna dokumentacja księgowa, jeśli wymagana umową.

## Proponowana struktura opisu

1. **Cel i odbiorcy.** Jakie potrzeby grupy i cele projektu obsługiwała gra?
2. **Przygotowanie.** Kto sprawdził trasę, treść zadań, dostępność i bezpieczeństwo? Kiedy wykonano próbę?
3. **Przebieg.** Ile osób i drużyn rzeczywiście uczestniczyło, jak długo trwało wydarzenie, jakie działania wykonano?
4. **Rezultaty.** Co wynika z eksportu i obserwacji, a czego nie da się z tych danych wywnioskować?
5. **Problemy i reakcje.** Zasięg, GPS, sprzęt, wsparcie uczestników, incydenty i zastosowane rozwiązania.
6. **Wnioski i trwałość.** Co pozostaje po wydarzeniu, jak można wykorzystać grę ponownie i co wymaga poprawy?
7. **Załączniki.** Rzeczywiste dokumenty z datą, źródłem i właściwymi zasadami dostępu.

Nie wpisuj do sprawozdania fikcyjnych uczestników, rezultatów, historii miasta, zgód ani ocen urzędu. Gra demonstracyjna jest materiałem szkoleniowym; jej wyniki nie są dowodem przeprowadzenia wydarzenia.
