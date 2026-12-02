# Propozycja bazy punktów gry w Płocku

Materiał odpowiada na [GitHub issue #25](https://github.com/gra-terenowa-elektryk/gra-terenowa-elektryk/issues/25).

Dziesięć propozycji miejsc w różnych częściach miasta, z pięcioma terenowymi podpunktami przy każdym. Linki Google Maps otwierają pinezkę według współrzędnych. Pinezki są orientacyjne: przed publikacją przenieś je na bezpieczny, ogólnodostępny chodnik lub plac i przejdź całą trasę pieszo.

Współrzędne pochodzą z geokodowania nazw miejsc (OpenStreetMap/Nominatim); nie są pomiarem GPS wejść. Nazwy i opis atrakcji można sprawdzić w [miejskim katalogu turystycznym](https://nowy.plock.eu/turysta/co-warto-zobaczyc/) oraz w [miejskim portalu mapowym](https://geodezja.plock.eu/). Punkty przy muzeum, zoo, kościele i stadionie są wyłącznie propozycjami spotkania na zewnątrz. Nie wymagaj wejścia na teren płatny, zamknięty ani związany z uroczystością.

## Zestawy pięciu przystanków

Zestawy A i B obejmują różne części miasta; C jest wariantem mieszanym. Link prowadzi do pieszej trasy Google Maps. Czas i przebieg mogą się zmieniać zależnie od dostępnych przejść, remontów i godzin otwarcia, więc sprawdź je przed wydarzeniem.

| Wariant gry | Kolejność proponowanych przystanków | Trasa |
| --- | --- | --- |
| A — centrum i zachód | Stary Rynek → Katedra → Zoo → Sobótka → Radziwie | [Otwórz trasę pieszą](https://www.google.com/maps/dir/?api=1&origin=52.5448092%2C19.6852860&destination=52.5248800%2C19.6815563&waypoints=52.5409594%2C19.6895957%7C52.5355038%2C19.7018698%7C52.5463658%2C19.6728303&travelmode=walking) |
| B — północ i wschód | Orlen Stadion → Dworzec → Muzeum Mazowieckie → Park Północny → Borowiczki | [Otwórz trasę pieszą](https://www.google.com/maps/dir/?api=1&origin=52.5619871%2C19.6842373&destination=52.5140081%2C19.7685155&waypoints=52.5524372%2C19.7124479%7C52.5433817%2C19.6902707%7C52.5398687%2C19.7547718&travelmode=walking) |
| C — wariant mieszany | Sobótka → Muzeum Mazowieckie → Stary Rynek → Dworzec → Park Północny | [Otwórz trasę pieszą](https://www.google.com/maps/dir/?api=1&origin=52.5463658%2C19.6728303&destination=52.5398687%2C19.7547718&waypoints=52.5433817%2C19.6902707%7C52.5448092%2C19.6852860%7C52.5524372%2C19.7124479&travelmode=walking) |

W aplikacji każda drużyna losuje podzbiór punktów i ich kolejność. Aby użyć dokładnie jednego z powyższych zestawów, utwórz osobną grę zawierającą tylko jego pięć punktów; aplikacja nadal może ułożyć ich kolejność inaczej.

Do testu jest gotowa gra z pięcioma przystankami i 25 pytaniami z kluczami odpowiedzi. Uruchom `python scripts/create_plock_demo.py`; dane gry oraz źródła każdego punktu są w [plock_demo_data.json](../scripts/plock_demo_data.json). Gra testowa wykorzystuje Stary Rynek, katedrę, Muzeum Mazowieckie, wejście do ZOO i Sobótkę. Pytania o Sobótce oznaczają legendę jako legendę.

## Punkty i podpunkty

Podpunkty są propozycjami krótkich aktywności do przygotowania w panelu. Zadania obserwacyjne sprawdź na miejscu i uzupełnij ich klucz odpowiedzi po rekonesansie. Do wyzwań bez jednej odpowiedzi pasuje zadanie zdjęciowe z ręczną akceptacją; nie fotografuj osób postronnych, tablic rejestracyjnych ani wnętrz bez zgody.

### 1. Stary Rynek

- Współrzędne: `52.5448092, 19.6852860` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5448092%2C19.6852860)
- Miejski opis: [Stary Rynek](https://nowy.plock.eu/stary-rynek/)
- Podpunkty:
  1. Odszukajcie z publicznego placu detal, który powtarza się na co najmniej dwóch fasadach, i opiszcie go jednym zdaniem.
  2. Znajdźcie tablicę lub znak informacyjny dostępny z placu i zanotujcie jedno słowo z jego treści.
  3. Wskażcie na mapie bezpieczne przejście piesze w stronę następnego punktu.
  4. Ułóżcie krótką, trzywyrazową nazwę dla swojej drużyny inspirowaną tym miejscem.
  5. Zróbcie zdjęcie cienia drużyny na nawierzchni, bez twarzy i przechodniów.

### 2. Katedra Wniebowzięcia NMP

- Współrzędne: `52.5409594, 19.6895957` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5409594%2C19.6895957)
- Miejski opis: [Bazylika katedralna](https://nowy.plock.eu/bazylika-katedralna/)
- Podpunkty:
  1. Z publicznej drogi opiszcie dwa kształty widoczne w zarysie budynku; nie wchodźcie na zamknięty teren.
  2. Znajdźcie publiczną informację o miejscu i zapiszcie, gdzie można sprawdzić zasady zwiedzania.
  3. Ustalcie, w którym kierunku od punktu leży Wisła, korzystając z mapy.
  4. Wybierzcie jedną zasadę właściwego zachowania w miejscu kultu: cisza i szacunek dla osób modlących się.
  5. Zróbcie zdjęcie detalu widocznego z ogólnodostępnej drogi; nie fotografujcie osób.

### 3. Muzeum Mazowieckie

- Współrzędne: `52.5433817, 19.6902707` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5433817%2C19.6902707)
- Miejski opis: [Muzeum Mazowieckie](https://nowy.plock.eu/muzeum-mazowieckie/)
- Podpunkty:
  1. Z zewnątrz wskażcie detal architektoniczny, który chcecie zapamiętać, i opiszcie jego kształt.
  2. Odszukajcie informację, gdzie sprawdzić aktualne godziny i zasady wejścia do muzeum.
  3. Wybierzcie właściwe zachowanie wobec eksponatów: oglądać i nie dotykać, chyba że muzeum wyraźnie pozwala.
  4. Ułóżcie pytanie, na które chcielibyście poznać odpowiedź podczas zwiedzania.
  5. Zróbcie zdjęcie zewnętrznego detalu z miejsca publicznego, bez wnętrz i osób.

### 4. Ogród Zoologiczny — okolica wejścia

- Współrzędne przy publicznym wejściu: `52.5368549, 19.7007807` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5368549%2C19.7007807)
- Miejski opis: [Ogród Zoologiczny](https://nowy.plock.eu/ogrod-zoologiczny/)
- Podpunkty:
  1. Sprawdźcie z publicznego miejsca, gdzie znajdują się oficjalne informacje dla odwiedzających.
  2. Wybierzcie bezpieczne zachowanie przy zwierzętach: nie karmić ich i nie hałasować.
  3. Wymyślcie jedno pytanie o ochronę przyrody, które zadalibyście podczas wizyty w zoo.
  4. Na mapie zaplanujcie drogę do następnego punktu wyłącznie chodnikami i przejściami dla pieszych.
  5. Zróbcie zdjęcie własnego symbolu drużyny narysowanego na kartce; nie fotografujcie zwierząt poza zasadami zoo.

### 5. Plaża Sobótka

- Współrzędne: `52.5463658, 19.6728303` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5463658%2C19.6728303)
- Miejski opis: [Sobótka](https://nowy.plock.eu/sobotka/)
- Podpunkty:
  1. Z bezpiecznej, oznaczonej trasy wskażcie dwa różne elementy krajobrazu widoczne w okolicy.
  2. Z mapy odczytajcie, w którą stronę płynie Wisła; nie podchodźcie do wody, by rozwiązać zadanie.
  3. Wybierzcie, co zrobić, gdy fragment plaży jest zamknięty: ominąć go i trzymać się oznaczeń.
  4. Wymyślcie krótką zasadę „zostaw miejsce takim, jakim je zastaliśmy”.
  5. Zróbcie zdjęcie naturalnej faktury gruntu z wyznaczonej ścieżki, bez osób i bez wchodzenia na skarpę.

### 6. Dworzec kolejowy i autobusowy

- Współrzędne: `52.5524372, 19.7124479` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5524372%2C19.7124479)
- Miejski opis: [Dworzec Płock](https://nowy.plock.eu/dworzec-plock/)
- Podpunkty:
  1. Wskażcie z publicznej przestrzeni oznaczenie, które pomaga pasażerowi znaleźć właściwy peron lub przystanek.
  2. Ustalcie, gdzie można bezpiecznie poczekać na resztę drużyny, nie blokując przejścia.
  3. Wybierzcie właściwą zasadę: tory przekraczamy tylko w miejscach do tego przeznaczonych.
  4. Znajdźcie informację o dostępności dworca lub sposobie uzyskania pomocy podróżnym.
  5. Zróbcie zdjęcie własnej mapki podróży, bez osób, biletów i ekranów z danymi.

### 7. Orlen Stadion — publiczne dojście

- Współrzędne: `52.5619871, 19.6842373` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5619871%2C19.6842373)
- Miejski opis osiedla: [Łukasiewicza](https://nowy.plock.eu/lukasiewicza/)
- Podpunkty:
  1. Z drogi publicznej opiszcie jeden element, po którym rozpoznajecie obiekt sportowy.
  2. Wymyślcie okrzyk drużyny, który nikogo nie obraża i trwa najwyżej pięć sekund.
  3. Wybierzcie przykład fair play: pomóc przeciwnikowi, gdy upadnie.
  4. Znajdźcie bezpieczne przejście w stronę kolejnego punktu; nie przechodźcie przez parking ani wjazd.
  5. Ułóżcie z własnych dłoni symbol sportowy i sfotografujcie go bez twarzy.

### 8. Park Północny

- Współrzędne: `52.5398687, 19.7547718` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5398687%2C19.7547718)
- Miejski opis osiedla: [Podolszyce Północ](https://nowy.plock.eu/podolszyce-polnoc/)
- Podpunkty:
  1. Wskażcie trzy różne odgłosy, które można usłyszeć z alejki; nie zrywajcie ani nie dotykajcie roślin.
  2. Z mapy wybierzcie dwie alejki, którymi da się dojść do wyjścia bez skracania drogi przez zieleń.
  3. Wybierzcie zachowanie, które pomaga utrzymać park: zabrać swoje śmieci ze sobą.
  4. Opiszcie kolor lub kształt jednego elementu przyrody, który sami zauważyliście.
  5. Zróbcie zdjęcie liścia leżącego na ziemi, nie odrywając go od rośliny.

### 9. Kościół św. Benedykta — Radziwie

- Współrzędne: `52.5248800, 19.6815563` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5248800%2C19.6815563)
- Informacje o osiedlu: [Radziwie](https://nowy.plock.eu/radziwie/)
- Podpunkty:
  1. Z ogólnodostępnej drogi wskażcie kierunek, z którego przyszliście; nie wchodźcie na teren podczas nabożeństwa.
  2. Zapiszcie jedną rzecz, którą sprawdzicie przed wejściem do obiektu sakralnego, np. godziny i zasady odwiedzin.
  3. Wybierzcie zachowanie odpowiednie dla spokojnej okolicy: rozmawiać cicho i nie zastawiać wejścia.
  4. Wskażcie na mapie bezpieczną drogę pieszą do następnego punktu.
  5. Zróbcie zdjęcie własnej kompozycji z mapą lub kartką, bez osób i prywatnych posesji.

### 10. Park Borowiczki — okolica ul. Harcerskiej

- Współrzędne: `52.5140081, 19.7685155` · [Google Maps](https://www.google.com/maps/search/?api=1&query=52.5140081%2C19.7685155)
- Informacje o osiedlu: [Borowiczki](https://nowy.plock.eu/borowiczki/)
- Podpunkty:
  1. Z publicznej alejki wskażcie punkt orientacyjny, który pomoże wam znaleźć drogę powrotną.
  2. Wybierzcie trasę, która pozostaje na chodniku lub alejce, nawet jeśli jest dłuższa.
  3. Wymyślcie jedno pytanie o przyrodę, na które da się odpowiedzieć przez obserwację bez dotykania roślin.
  4. Podzielcie się rolami na kolejny odcinek: nawigacja, obserwacja i pilnowanie czasu.
  5. Zróbcie zdjęcie faktury nawierzchni lub własnego symbolu drużyny, bez fotografowania mieszkańców.

## Przed publikacją

- Przejdź każdy wariant w dzień, sprawdź chodniki, przejścia, dostępność i czas dojścia; trasy mogą wymagać skrócenia dla dzieci lub osób o ograniczonej mobilności.
- Zweryfikuj pinezki w Google Maps i na miejscu. W razie potrzeby przesuń je na publiczny chodnik, plac lub wejście.
- Potwierdź aktualne godziny, remonty, dostęp do parków, plaży i terenów przy obiektach. Nie używaj wejść do obiektów jako warunku zaliczenia.
- Zdecyduj, które z pięciu podpunktów stają się zadaniami w aplikacji. Przy odpowiedziach tekstowych wpisz zaakceptowane odpowiedzi po rekonesansie; przy zdjęciach ustaw ręczną weryfikację.
- Zadbaj o zgodę opiekunów, plan awaryjny, wodę i możliwość pominięcia miejsca niedostępnego w dniu gry.

Źródła współrzędnych: [OpenStreetMap/Nominatim](https://www.openstreetmap.org/copyright). Informacje miejskie: [turystyka Płocka](https://nowy.plock.eu/turysta/co-warto-zobaczyc/) i [miejski portal mapowy](https://geodezja.plock.eu/). Współrzędne i proponowane dojścia są punktami startowymi do rekonesansu, nie zaświadczeniem o dostępności.
