# Gra terenowa — aplikacja mobilna (Expo)

## Uruchomienie

1. Uruchom API na porcie 8000 (`cd api && uv run python -m app --reload`).
2. Skopiuj `.env.example` do `.env` i ustaw `EXPO_PUBLIC_API_URL`.
3. `npm install` → `npm start`.

Na Androidzie w emulatorze użyj `http://10.0.2.2:8000/api/v1`. Fizyczne urządzenie wymaga adresu LAN komputera z API.

## Zakres (bieżący)

- Ekran dołączenia (`POST /teams/join`).
- Poczekalnia z odświeżaniem sesji co 5 s i startem trasy.
- Zapis tokenu (Secure Store) i paczki gry (Async Storage).
- Rozgrywka: bieżący krok, odkrycie, podpowiedzi (mieszkaniec), zadania tekst/wybór/GPS, **zdjęcie (multipart)**, skrzynka sync, **ranking oficjalny**, **Nawiguj**, finish.
- Typografia IBM Plex Sans / Mono, wariant **ghost** i potwierdzenie przy „Pomiń zadania”.
- Typy drużyny z Orval (`npm run openapi:sync`); wywołania przez `generated/teams.ts` + `teamFetch(token)` (multipart zadań zostaje w `apiFetch`).