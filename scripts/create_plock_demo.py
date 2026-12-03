"""Tworzy nową, pięciopunktową grę testową opartą na źródłach miejskich.

Domyślnie zapisuje wyłącznie do lokalnego API. Każde wykonanie tworzy nową grę
i lobby; dane punktów i zadań znajdują się w plock_demo_data.json.
"""

import argparse
import json
import os
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen


DATA_PATH = Path(__file__).with_name("plock_demo_data.json")
CHECKPOINTS = json.loads(DATA_PATH.read_text(encoding="utf-8"))["points"]
TASK_COUNT = sum(len(point["tasks"]) for point in CHECKPOINTS)

GAME = {
    "title": "Płock w terenie — 25 pytań testowych",
    "description": (
        "Testowa gra na pięciu punktach: Stary Rynek, katedra, Muzeum Mazowieckie, "
        "okolica wejścia do ZOO i Plaża Sobótka. Pytania wykorzystują miejskie "
        "opisy tych miejsc. Sprawdź dojście i aktualną dostępność przed grą."
    ),
    "welcome_text": (
        "To test działania gry na prawdziwych punktach Płocka. Pięć przystanków "
        "ma po pięć pytań. Trasę można przejść w terenie albo ustawić lokalizację "
        "emulatora na współrzędne bieżącego punktu."
    ),
    "rules_text": (
        "Poruszajcie się chodnikami i wyznaczonymi przejściami. Nie wchodźcie "
        "na teren zamknięty ani płatny; punkt przy ZOO jest na zewnątrz, przy "
        "publicznym wejściu. Pytania sprawdzają informacje z miejskich stron. "
        "Ostatnie pytanie przy Sobótce dotyczy legendy, nie faktu historycznego."
    ),
}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8000/api/v1")
    parser.add_argument(
        "--allow-remote",
        action="store_true",
        help="Jawnie zezwól na zapis poza localhost (wymaga HTTPS).",
    )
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

    def call(method: str, path: str, payload: dict | None = None) -> dict:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
        request = Request(
            base + path,
            data=data,
            method=method,
            headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
        )
        with urlopen(request, timeout=20) as response:
            return json.load(response)

    try:
        game = call("POST", "/games", GAME)
        for index, point in enumerate(CHECKPOINTS, start=1):
            checkpoint_body = {
                key: value for key, value in point.items() if key not in {"tasks", "source_url"}
            }
            checkpoint_body.update(
                {
                    "sort_order": index,
                    "story_text": f"Źródło informacji: {point['source_url']}",
                    "extra_clue_text": "Trzymajcie się publicznych dróg i miejskich oznaczeń.",
                    "confirm_by": "either",
                    "reveal_as": "route",
                }
            )
            checkpoint_body = call("POST", f"/games/{game['id']}/checkpoints", checkpoint_body)
            checkpoint = checkpoint_body.get("checkpoint", checkpoint_body)
            for task in point["tasks"]:
                call("POST", f"/checkpoints/{checkpoint['id']}/tasks", task)

        call("POST", f"/games/{game['id']}/publish")
        lobby = call("POST", f"/games/{game['id']}/lobbies")
        print("Utworzono nową, opublikowaną grę testową Płocka.")
        print(f"Punkty: {len(CHECKPOINTS)} | zadania: {TASK_COUNT}")
        print("Kod lobby:", lobby["join_code"])
        print("Id gry:", game["id"])
        print("W panelu rozpocznij lobby; do gry dołącz kodem wyświetlonym powyżej.")
        print("Źródła, pinezki i warianty tras: docs/BAZA_PUNKTOW_PLOCK.md")
        return 0
    except HTTPError as error:
        print(f"API odmówiło operacji (HTTP {error.code}). Sprawdź token i serwer.", file=sys.stderr)
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        print(f"Nie udało się utworzyć gry testowej: {type(error).__name__}.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
