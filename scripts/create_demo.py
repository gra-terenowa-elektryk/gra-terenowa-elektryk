"""Tworzy odizolowaną grę szkoleniową przez publiczny kontrakt API.

Uruchamiaj jawnie na serwerze przeznaczonym do prezentacji, nigdy automatycznie.
Punkty i opowieści są ćwiczeniem, nie zweryfikowaną trasą turystyczną.
"""

import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

TITLE = "Trening patrolu — demonstracja"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8000/api/v1")
    parser.add_argument("--allow-remote", action="store_true", help="Jawna zgoda na zapis na serwerze innym niż localhost")
    args = parser.parse_args()
    parsed = urlparse(args.api_url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password:
        parser.error("Podaj adres HTTP(S) API bez danych logowania w URL.")
    is_local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if not is_local and not args.allow_remote:
        parser.error("Zapis na zdalnym serwerze wymaga --allow-remote.")
    if not is_local and parsed.scheme != "https":
        parser.error("Zdalny serwer wymaga HTTPS.")
    token = os.environ.get("ADMIN_TOKEN", "dev" if is_local else "")
    if not token:
        parser.error("Ustaw ADMIN_TOKEN w środowisku.")
    base = args.api_url.rstrip("/")

    def call(method, path, payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        request = Request(base + path, data=data, method=method, headers={
            "Authorization": "Bearer " + token, "Content-Type": "application/json"
        })
        with urlopen(request, timeout=20) as response:
            return json.load(response)

    try:
        # Każde wykonanie to osobna prezentacja; nie modyfikuje istniejących gier.
        game = call("POST", "/games", {
            "title": TITLE,
            "description": "Gra szkoleniowa przy stanowisku prezentacyjnym. Nie jest trasą do przejścia po mieście.",
            "welcome_text": "Witajcie, patrolu! Przećwiczcie wspólnie trzy zadania. Wszystkie stacje są w miejscu prezentacji.",
            "rules_text": "Zostańcie przy stanowisku i wykonujcie zadania razem. Miejsca potwierdzacie nazwą stacji. "
            "To ćwiczenie obsługi aplikacji; zdjęcia ani wyjście w teren nie są potrzebne. "
            "Po pobraniu trasy możecie wyłączyć sieć, a na końcu połączyć się ponownie i wysłać wynik.",
        })
        tasks = [
            ("Stacja współpracy", "Odszukajcie przy stanowisku nazwę: Stacja współpracy.",
             "Jak nazywa się program tej prezentacji?", "text_input", {"accepted_answers": ["Erasmus+", "Erasmus"]},
             "Pierwsze zadanie zakończone. Wspólne uzgodnienie odpowiedzi pozwala włączyć cały patrol do gry."),
            ("Stacja bezpieczeństwa", "Wasz kolejny cel nosi nazwę: Stacja bezpieczeństwa.",
             "Co robicie, kiedy ktoś z patrolu źle się poczuje?", "single_choice",
             {"options": [{"id": "a", "label": "Informujemy opiekuna i zostajemy razem"},
                          {"id": "b", "label": "Zostawiamy tę osobę i idziemy dalej"}], "correct_option_id": "a"},
             "Bezpieczeństwo uczestników jest ważniejsze od wyniku. W prawdziwej grze postępujcie według instrukcji opiekuna."),
            ("Stacja różnorodności", "Ostatnia stacja treningu to: Stacja różnorodności.",
             "Zaznaczcie dwie rzeczy, które pomagają wspólnie rozwiązywać zadania.", "multi_choice",
             {"options": [{"id": "a", "label": "Słuchanie pomysłów innych"},
                          {"id": "b", "label": "Dzielenie się rolami"},
                          {"id": "c", "label": "Wykluczanie nowych osób"}], "correct_option_ids": ["a", "b"]},
             "Trening ukończony. Zapiszcie, co było proste, a co warto wyjaśnić przed grą w terenie."),
        ]
        for index, (name, clue, prompt, task_type, config, story) in enumerate(tasks, 1):
            checkpoint_body = call("POST", f"/games/{game['id']}/checkpoints", {
                "place_name": name, "clue_text": clue, "story_text": story,
                "extra_clue_text": "Wpiszcie nazwę stacji podaną we wskazówce.",
                "confirm_by": "name", "reveal_as": "name",
                "lat": 0, "lng": 0, "radius_m": 50, "sort_order": index,
            })
            checkpoint = checkpoint_body.get("checkpoint", checkpoint_body)
            call("POST", f"/checkpoints/{checkpoint['id']}/tasks", {
                "prompt": prompt, "task_type": task_type, "task_config": config,
            })
        call("POST", f"/games/{game['id']}/publish")
        lobby = call("POST", f"/games/{game['id']}/lobbies")
        print("Utworzono osobną grę treningową i poczekalnię.")
        print("Kod dołączenia:", lobby["join_code"])
        print("Id gry:", game["id"])
        print("Dołączcie jako mieszkańcy, a następnie rozpocznijcie lobby w panelu organizatora.")
        return 0
    except HTTPError as error:
        print(f"API odmówiło operacji (HTTP {error.code}). Sprawdź token i panel. Utworzony szkic można dokończyć w panelu.", file=sys.stderr)
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        print(f"Nie ukończono tworzenia demonstracji: {type(error).__name__}. Sprawdź serwer i połączenie.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
