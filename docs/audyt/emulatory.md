# Test gry na emulatorach Androida

Data: **2 grudnia 2026**. Obie próby używały natywnego interfejsu aplikacji i rzeczywistego lokalnego API. Automat tworzył lobby, dołączał drużynę i odpowiadał na pytania przez ekran gry; współrzędne emulatora ustawiał na punktach trasy.

| Emulator | Przebieg | Rezultat |
|---|---|---|
| Pixel 8 API 35 (`emulator-5554`) | Gra online, 5 punktów i 25 pytań | 150 pkt; ekran końcowy zgodny z wynikiem API |
| Pixel 7 API 35 (`emulator-5556`) | Gra z pierwszą odpowiedzią offline, wymuszonym restartem aplikacji i synchronizacją | 25/25 odpowiedzi, 5/5 punktów, 150 pkt; test zaliczony |

W próbie Pixel 7 po zapisaniu trasy wyłączono Wi-Fi i transmisję danych, udzielono pierwszej odpowiedzi, zamknięto proces aplikacji i uruchomiono go ponownie. Odpowiedź pozostała widoczna lokalnie, a wynik serwera nie zmienił się przed przywróceniem sieci. Po synchronizacji API wykazało 25 odpowiedzi i oficjalny wynik 150 pkt.

Dowody z testu:

- [Pixel 8 — ekran wyniku](emulatory/pixel8-final.png)
- [Pixel 7 — odpowiedź zapisana offline](emulatory/pixel7-offline-answer.png)
- [Pixel 7 — odpowiedź po restarcie aplikacji](emulatory/pixel7-after-restart.png)
- [Pixel 7 — wynik po synchronizacji](emulatory/pixel7-final.png)
- [Wyniki automatu](emulatory/wyniki.json)

Test można powtórzyć poleceniem `uv run scripts/test_android_emulator.py --game-id ID_GRY --serial emulator-5556 --offline`; wariant bez `--offline` sprawdza zwykły przebieg. Skrypt wymaga uruchomionego lokalnego API i zainstalowanej aplikacji deweloperskiej na wskazanym emulatorze. Szczegóły adresów i uruchomienia opisuje [instrukcja](../URUCHOMIENIE.md).

Testy wykonano na dwóch emulatorach Androida; nie zastępują one próby GPS i aparatu na fizycznym telefonie.
