# Wytyczne UI

Kontrakt wizualny panelu i aplikacji. Ekrany i stany: [04-panel-admina.md](04-panel-admina.md), [05-aplikacja-mobilna.md](05-aplikacja-mobilna.md). Ten dokument nie zmienia API, odsłaniania kroków ani etykiet przycisków.

Jednostka kanoniczna: **dp**. W panelu (web, 1×) `1 dp = 1 px`. W Expo: density-independent pixel. Tokeny z tabel poniżej idą później do zmiennych CSS w `admin/` i motywu RN w `mobile/`.

Źródła liczb (nie kopiujemy całego Materialu):

- [Material Design 3 — Spacing tokens](https://m3.material.io/styles/spacing/tokens) — baza `space100 = 8 dp`.
- [Material Design 3 — Grids](https://m3.material.io/foundations/layout/grids-spacing/grids) — kolumny i gutter wg okna.
- [Android — Grids and units](https://developer.android.com/design/ui/mobile/guides/layout-and-content/grids-and-units) — siatka 8 dp, cele 48 dp.
- [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) — focus, safe area, błędy przy polu, `prefers-reduced-motion`.

Dark mode nie wchodzi. Paleta jest dzienno-terenowa. Własne kafelki mapy są poza zakresem [00](00-zakres-i-zalozenia.md).

## Paleta 60 / 30 / 10

Procenty to udział na typowym ekranie: **tło / atrament / akcent**. Nie liczba tokenów i nie liczba przycisków.

- **60% oat i pochodne oat** — wszystkie tła (ekran, karty, belki, pola, overlay chrome).
- **30% forest** — tekst, ikony, obrysy. Forest **nie** wypełnia paneli, sidebara ani belki.
- **10% tomato** — wyłącznie akcent (jedna primary, kara, błąd, kick/block). Nie akapit, nie tło ekranu.

| Token | Nazwa | Hex | Udział | Rola |
|-------|--------|-----|--------|------|
| `color-oat` | Oat milk | `#eee5d4` | 60% (tło) | Canvas i pochodne powierzchni. |
| `color-forest` | Forest green | `#1d4a35` | 30% (tekst) | Tytuły, ciało, etykiety, ikony, obrys secondary. |
| `color-tomato` | Tomato red | `#f2462e` | 10% (akcent) | Jedna akcja główna na widok, kara podpowiedzi, kick/block, odrzucenie zdjęcia, błąd walidacji, znacznik że wynik na telefonie jest lokalny. |

Nagłówek, belka wyniku, nawigacja panelu, stopka: tło oat (albo `oat-raised` / `oat-sunken`), treść forest. Przycisk drugorzędny: tło oat, obrys i etykieta forest — bez wypełnienia forest.

Tomato nie maluje całych ekranów. Ekran wykluczenia: tło oat, tekst forest, krawędź albo cienka belka tomato.

Kafelki Leaflet / OSM / mapa systemu **nie wchodzą** w 60/30/10. Chrome wokół mapy jest oat; „Lokalizuj” i „Nawiguj” to forest (secondary) albo tomato (gdy to jedyna primary).

Orientacja udziału (nie piksele):

```text
Każdy ekran:  oat+pochodne tło ~60%  |  forest tekst/ikony ~30%  |  tomato akcent ~10%
```

### Pochodne

Nie są nowymi kolorami marki. Pochodne **oat** zostają tłami. Pochodne **forest** zostają tuszem. Tomato zostaje akcentem.

| Token | Wartość | Warstwa | Użycie |
|-------|---------|---------|--------|
| `oat-raised` | oat, +4% luminancji względem `#eee5d4` albo oat bez zmiany + cień | tło | Karty, belka wyniku, nagłówek, QR. |
| `oat-sunken` | oat, −4% luminancji względem `#eee5d4` | tło | Pola formularzy, studzienka listy. |
| `oat-line` | forest przy `opacity: 0.18` | tło (kreska) | Obramowania, podziałki. Nadal powierzchnia, nie atrament. |
| `on-oat` | `#1d4a35` (alias `color-forest`) | tekst | Cały tekst i ikony na oat. |
| `forest-muted` | forest przy `opacity: 0.8` na oat | tekst | Etykiety, `play_status`, „brak sieci”; także na oat-sunken kontrast co najmniej 4,5:1. |
| `on-tomato` | `#ffffff` | tekst na akcencie | Tylko etykieta na wypełnieniu tomato. |
| `tomato-pressed` | `#c73622` | akcent | Hover i active tomato. |
| `tomato-action` | `#bc341f` | akcent | Wypełnienie przycisku z białą etykietą; ciemniejszy wariant dla kontrastu. |

Nie ma tokenu tła `color-forest` na ekranach. `on-forest` (oat na zieleni) nie wchodzi do UI.

Tomato na oat **nie** jest kolorem akapitu. Mały tekst tomato na oat nie spełnia WCAG AA. Oryginalne `#f2462e` pozostaje akcentem ikon, linii i chipów z tekstem forest. Przyciski z białą etykietą używają `tomato-action` (`#bc341f`) zamiast jaśniejszego koloru marki, by zapewnić czytelny kontrast tekstu.

## Spacing

Siatka bazowa 8 dp. Wartości 4 dp tylko wewnątrz kontrolki (ikona–etykieta). Innych liczb (15, 18, 20) nie ma. Wyjątek: `radius_m` na mapie to dane, nie spacing UI.

| Token | dp | Typowe użycie |
|-------|----|----------------|
| `space-50` | 4 | Odstęp ikona–etykieta wewnątrz przycisku. |
| `space-100` | 8 | Gap w grupie chipów, padding ikony. |
| `space-150` | 12 | Pion wiersza listy w panelu. |
| `space-200` | 16 | Domyślny `padding.page` compact, padding karty. |
| `space-300` | 24 | Odstęp między sekcjami, `padding.page` medium. |
| `space-400` | 32 | Przerwa między blokami (zasady vs przycisk). |
| `space-500` | 40 | Opcjonalny rytm między hero a treścią. |
| `space-600` | 48 | Minimum celu dotykowego; `padding.page` expanded gdy treść luźna. |
| `space-800` | 64 | Hero: ekran końca, blok QR w lobby. |

Nazwy odpowiadają skali M3 (`space50` = 4 dp, `space100` = 8 dp). W kodzie zostaje zapis z myślnikiem jak w tabeli.

### Padding, gap, margin

| Semantyka | Token | Wartość |
|-----------|--------|---------|
| `padding.page` | compact / medium / expanded | 16 / 24 / 24–48 |
| `padding.card` | `space-200` | 16 |
| `padding.control` | pion `space-100`–`space-150`, poziom `space-200` | 8–12 / 16 |
| `gap.stack` | między blokami na ekranie | 24 (`space-300`) |
| `gap.inline` | w wierszu akcji | 8 (`space-100`) |
| `gap.section` | między sekcjami kreatora | 32 (`space-400`) |

Padding = oddech wewnątrz komponentu. Gap = odstęp między rodzeństwem w stacku. **Nie** `margin-bottom` na każdym dziecku.

Margin zewnętrzny strony = 0. Krawędź ekranu to `padding.page` plus safe area.

### Safe area

Mobile: `padding.page` + inset (`env(safe-area-inset-*)` / `useSafeAreaInsets`). Dolna belka (oat) wciąga inset. Treść nie wchodzi pod home indicator ani notch.

### Okna i kolumny

Uproszczenie klas okna M3:

| Okno | Szerokość | Kolumny | Gutter | `padding.page` |
|------|-----------|---------|--------|----------------|
| Compact | &lt; 600 dp | 4 | 16 | 16 |
| Medium | 600–839 dp | 8 | 24 | 24 |
| Expanded | ≥ 840 dp | 12 | 24 | 24–48 |

Panel: treść kreatora max 1280 dp, wyśrodkowana. Lista gier i lobby na expanded mogą zająć pełną szerokość siatki.

### Dwie gęstości, jedna skala

**Aplikacja (teren):** cele 48×48 dp. Przyciski główne („Rozpocznij grę”, „Lokalizuj”, „Zakończ i wyślij”) wysokość 56 dp, szerokość pełnego rzędu treści. Jeden bieżący krok. Bez gęstych tabel.

**Panel:** wiersze lobby i kolejki zdjęć mogą mieć padding pionowy `space-150`. Hit target kick / accept / reject zostaje 48 dp. Gęstość poniżej 48 dp tylko po jawnym ustawieniu użytkownika (M3: density opt-in). Domyślnie nie.

## Ekrany

Wartości `padding.page` zależą od okna (16 / 24). `gap.stack` = 24 między tytułem, tekstem i CTA.

| Ekran | Kontrakt | Spacing |
|-------|----------|---------|
| Dołączenie | [05](05-aplikacja-mobilna.md) | Formularz w `padding.page`, `gap.stack` między polami 16, CTA tomato na dole. |
| Poczekalnia i zasady | 05 | Tytuł, `welcome_text`, `rules_text`, informacja że lobby `waiting`. CTA wstrzymane do `ready`. |
| Panel główny po starcie lobby | 05 | Zasady jeszcze raz, „Rozpocznij grę” tomato 56 dp. |
| Rozgrywka | 05 | Clue / cel, mapa albo pole nazwy, akcje. CTA tomato przyklejone do dołu (safe area). Belka wyniku: tło oat, wynik forest. |
| Notatka i następny krok | 05 | `story_text` na oat, `gap.section` przed wskazówką kolejnego miejsca. |
| Skrzynka / wysyłka | 05 | Stany `pending` / `uploading` / `acked` / `rejected`. Forest muted przy braku sieci. |
| Koniec (lokalny) | 05 | Hero `space-800`, wynik tabular. Tomato znaczy, że finish nie zwrócił 200. |
| Koniec (oficjalny) | 05 | To samo, `place` i `score` z API jako forest na oat. |
| Wykluczenie | 05 | Tło oat, treść forest, krawędź tomato. Token wyczyszczony. |
| Lista gier | [04](04-panel-admina.md) | Kolumna `padding.page` 24 na medium+, wiersz pion 12–16. Pusty filtr zostaje na stronie. |
| Kreator | 04 | Formularz `padding.card` 16. Mapa pełna wysokość swojej kolumny. `gap.section` 32 między metryką, punktacją i listą punktów. |
| Lobby | 04 | QR i `join_code` w bloku `space-800`. Lista drużyn jak lista gier. Start / finish: tomato tylko na akcji, która w danym stanie jest jedyną główną. |
| Kolejka zdjęć | 04 | Miniatura + akcje 48 dp. Błąd sieci: wiersz zostaje, komunikat przy wierszu. |

Tomato nie odsłania kolejnych punktów trasy. UI nadal pokazuje jeden bieżący krok.

## Typografia

| Rola | Kroj | Gdzie |
|------|------|--------|
| UI i treść | IBM Plex Sans | Zasady, clue, formularze, nawigacja. |
| Dane | IBM Plex Mono | `join_code`, score, współrzędne, maska liter, `points_to_visit`. |

Kolor kroju: `color-forest` / `on-oat`. `forest-muted` na metadanych. Tomato nie składa akapitu.

Skala: 14 / 16 / 20 / 24 / 32. Ciało 16. Tytuł ekranu 24 albo 32 (hero końca i QR). Etykieta pola 14.

`font-variant-numeric: tabular-nums` na score, `place`, `points_to_visit`, `radius_m`.

Etykiety przycisków zostają jak w 05: „Rozpocznij grę”, „Lokalizuj”, „Nawiguj”, „Pomiń zadania”, „Zakończ i wyślij”. Sentence case. Nie Title Case.

## Przyciski i stany

Jedna akcja główna na widok.

| Wariant | Tło | Tekst | Przykład |
|---------|-----|-------|----------|
| Primary | tomato | `on-tomato` | „Rozpocznij grę”, „Zakończ i wyślij”, publikacja, accept zdjęcia gdy to jedyna kolejka. |
| Secondary | oat | forest, obrys `oat-line` | „Lokalizuj”, „Nawiguj”, zapis metryki. |
| Ghost | przezroczyste | forest | Cofnięcie, „Pomiń zadania” (niszczące — z potwierdzeniem). |
| Destructive | tomato | `on-tomato` | Kick, block, reject. Na widoku z inną primary: destructive jest jedyną tomato. |

Błąd API (`lobby_not_found`, `team_name_taken`, `409`, …) przy polu albo przy kontrolce, która go wywołała. Toast nie zastępuje komunikatu przy polu.

Brak sieci: `forest-muted`, tekst że akcja wymaga internetu. Tomato na „Zakończ i wyślij” tylko gdy przycisk jest wstrzymany **i** to jedyna blokada końca — etykieta nadal wyjaśnia, że potrzebny jest internet.

## Dostępność

- Tekst: forest na oat (`on-oat`). AA dla 16 dp. Nie składać akapitu na wypełnieniu forest.
- Tomato nie jest jedynym nośnikiem: kara ma etykietę i zmianę wyniku.
- Cel 48×48 dp; główne CTA mobile 56 dp.
- `:focus-visible` na kontrolkach panelu. Nie `outline: none` bez zamiennika.
- `prefers-reduced-motion`: bez ozdobnego ruchu; stany sieci i skrzynki zostają czytelne bez animacji.
- Pola: etykieta powiązana z kontrolką. Błąd: `aria-live="polite"` albo analog w RN.
- Przycisk tylko z ikoną: `aria-label` / `accessibilityLabel`.
- Nie wyłączać zoomu (`user-scalable=no`).
- Full-bleed (mapa, belka oat): inset safe area.

## Poza tym dokumentem

Implementacja komponentów, CSS i motyw Expo. Lista miejsc i treści zadań. Zachowanie REST i socketów — bez zmian względem 02 i 03.
