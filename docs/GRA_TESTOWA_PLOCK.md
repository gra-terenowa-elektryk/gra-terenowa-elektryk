# Gotowa gra testowa Płocka w bazie danych

**Płock w terenie — 25 pytań testowych**: Stary Rynek, katedra, Muzeum Mazowieckie, okolica wejścia do ZOO i Plaża Sobótka. Każdy punkt zawiera pięć pytań. Łącznie: 10 odpowiedzi tekstowych, 12 pytań jednokrotnego wyboru i 3 wielokrotnego wyboru. Pełna treść, warianty odpowiedzi i klucze poprawnych odpowiedzi są zapisane w [plock_demo_data.json](../scripts/plock_demo_data.json).

Po pobraniu repozytorium uruchom API, a następnie w katalogu głównym:

```powershell
python scripts/create_plock_demo.py --ensure
```

Polecenie zapisuje punkty i pytania w trwałej bazie obsługiwanej przez API, publikuje grę i wypisuje identyfikator oraz kod pustego lobby. Można je ponawiać: porównuje treść pytań, klucze odpowiedzi, ustawienia punktów i punktację; wykorzystuje zgodną grę i puste oczekujące lobby. Zachowuje istniejące drużyny i wyniki. Jeżeli organizator zmienił treść, importer tworzy osobny zgodny egzemplarz, pozostawiając zmiany organizatora.

W panelu organizatora wybierz tę grę i rozpocznij lobby. Uczestnicy dołączają wypisanym kodem. Maksymalny wynik bez kar: **150 pkt** (5 potwierdzeń miejsca i 25 odpowiedzi). Miejsca można potwierdzać nazwą lub GPS. Bez `--ensure` skrypt celowo tworzy nową grę i nowe lobby.

Dla własnego serwera ustaw `ADMIN_TOKEN` w środowisku i podaj adres API:

```powershell
python scripts/create_plock_demo.py --ensure --api-url https://twoja-domena/api/v1 --allow-remote
```

Git przenosi treść i importer; zapis do wybranej bazy następuje po wykonaniu powyższego polecenia. Baza robocza SQLite nie jest kopiowana między instalacjami. Po imporcie pytania pozostają w bazie również po restarcie API.

Testy: `cd api; uv run pytest tests/test_plock_demo.py -q`. Sprawdzają rzeczywisty zapis i ukończenie 25 pytań przez API, 150 pkt na końcu, ponowienie importu bez duplikatów, zachowanie wyników i nienadpisywanie zmienionych odpowiedzi oraz podpowiedzi.
