"""Tworzy nową, pięciopunktową grę testową opartą na źródłach miejskich.

Domyślnie zapisuje wyłącznie do lokalnego API. --ensure wykorzystuje istniejącą
grę o tej samej treści, bez nadpisywania rozgrywek i powielania pytań.
Dane punktów i zadań znajdują się w plock_demo_data.json.
"""

import argparse
import json
import os
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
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
    "scoring": {
        "discovery_base": 5,
        "task_base": 5,
        "clue_1_cost": 1,
        "clue_2_cost": 2,
        "task_skip_cost": 4,
    },
}


def checkpoint_payload(index: int, point: dict) -> dict:
    return {
        **{key: value for key, value in point.items() if key not in {"tasks", "source_url"}},
        "sort_order": index,
        "story_text": f"Źródło informacji: {point['source_url']}",
        "extra_clue_text": "Trzymajcie się publicznych dróg i miejskich oznaczeń.",
        "letter_mask": point.get("letter_mask", ""),
        "confirm_by": "either",
        "reveal_as": "route",
    }


def matches_demo(game: dict) -> bool:
    """Porównuje treść i klucze odpowiedzi, nie tylko nazwę gry."""
    if game.get("status") != "published" or any(game.get(k) != v for k, v in GAME.items()):
        return False
    checkpoints = sorted(game.get("checkpoints", []), key=lambda cp: cp["sort_order"])
    if len(checkpoints) != len(CHECKPOINTS):
        return False
    for index, (actual, expected) in enumerate(zip(checkpoints, CHECKPOINTS), start=1):
        if any(actual.get(k) != v for k, v in checkpoint_payload(index, expected).items()):
            return False
        tasks = sorted(actual.get("tasks", []), key=lambda task: task["order"])
        if len(tasks) != len(expected["tasks"]):
            return False
        for order, (task, seed) in enumerate(zip(tasks, expected["tasks"]), start=1):
            config = dict(seed["task_config"])
            if seed["task_type"] == "text_input":
                config.setdefault("case_sensitive", False)
                config.setdefault("trim", True)
            elif seed["task_type"] == "multi_choice":
                config.setdefault("scoring", "all_or_nothing")
                config["correct_option_ids"] = sorted(config["correct_option_ids"])
            if (
                task["order"] != order
                or task["prompt"] != seed["prompt"]
                or task["task_type"] != seed["task_type"]
                or task["task_config"] != config
            ):
                return False
    return True


def find_demo(call) -> dict | None:
    page = 1
    while True:
        query = urlencode({"status": "published", "q": GAME["title"], "page": page, "per_page": 100})
        listing = call("GET", f"/games?{query}")
        for item in listing["data"]:
            detail = call("GET", f"/games/{item['id']}")
            if matches_demo(detail):
                return detail
        if page >= listing["meta"]["total_pages"]:
            return None
        page += 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8000/api/v1")
    parser.add_argument(
        "--ensure", action="store_true",
        help="Wgraj brakującą grę lub użyj identycznej opublikowanej gry; zachowaj historię i nie twórz duplikatów.",
    )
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
        game = find_demo(call) if args.ensure else None
        reused = game is not None
        if game is None:
            game = call("POST", "/games", GAME)
            for index, point in enumerate(CHECKPOINTS, start=1):
                response = call("POST", f"/games/{game['id']}/checkpoints", checkpoint_payload(index, point))
                checkpoint = response.get("checkpoint", response)
                for task in point["tasks"]:
                    call("POST", f"/checkpoints/{checkpoint['id']}/tasks", task)
            call("POST", f"/games/{game['id']}/publish")
        lobby = None
        if args.ensure:
            lobbies = call("GET", f"/games/{game['id']}/lobbies?status=waiting")["data"]
            lobby = next((item for item in lobbies if item["team_count"] == 0 and item["points_to_visit"] == len(CHECKPOINTS)), None)
        if lobby is None:
            lobby = call("POST", f"/games/{game['id']}/lobbies")
        print("Gra testowa Płocka jest już zapisana w bazie." if reused else "Utworzono nową, opublikowaną grę testową Płocka.")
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
