# /// script
# requires-python = ">=3.13"
# dependencies = ["uiautomator2==3.7.1"]
# ///
"""Przechodzi grę Płocka przez natywny interfejs Androida i sprawdza wynik w API.

Wymaga uruchomionego emulatora, zainstalowanej aplikacji i skonfigurowanego
adresu API w jej bundlu. Każde wykonanie tworzy nowe lobby w grze testowej.
Nie wysyła odpowiedzi przez API: gracz używa wyłącznie interfejsu aplikacji.
"""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

import uiautomator2

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "com.anonymous.graterenowaelektryk"
POINTS = json.loads((ROOT / "scripts/plock_demo_data.json").read_text(encoding="utf-8"))["points"]


class Android:
    def __init__(self, adb, serial, output):
        self.command = [adb, "-s", serial]
        self.output = output
        deadline = time.monotonic() + 120
        while self.run("shell", "getprop", "sys.boot_completed").strip() != b"1":
            assert time.monotonic() < deadline, "Android nie zakończył uruchamiania"
            time.sleep(1)
        self.device = uiautomator2.connect(serial)

    def run(self, *args):
        return subprocess.check_output([*self.command, *map(str, args)], timeout=30)

    def nodes(self):
        raw = self.device.dump_hierarchy().encode("utf-8")
        (self.output / "window.xml").write_bytes(raw)
        nodes = list(ET.fromstring(raw).iter("node"))
        anr = next((n for n in nodes if n.get("text") == "System UI isn't responding"), None)
        if anr is not None:
            wait = next((n for n in nodes if n.get("resource-id") == "android:id/aerr_wait"), None)
            if wait is not None:
                self.tap_node(wait)
                time.sleep(1)
                return self.nodes()
        warning = next((n for n in nodes if "Open debugger to view warnings" in n.get("content-desc", "")), None)
        if warning is not None:
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", warning.get("bounds")))
            self.run("shell", "input", "tap", x2 - (y2 - y1) // 2, (y1 + y2) // 2)
            return self.nodes()
        return nodes

    def find(self, label, nodes=None):
        return next((n for n in (nodes if nodes is not None else self.nodes())
                     if label in (n.get("text"), n.get("content-desc"))), None)

    def wait(self, label, timeout=30):
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            node = self.find(label)
            if node is not None:
                return node
            time.sleep(0.3)
        raise AssertionError(f"Nie znaleziono widoku: {label}")

    def tap_node(self, node):
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
        self.device.click((x1 + x2) // 2, (y1 + y2) // 2)

    def tap(self, label):
        deadline = time.monotonic() + 40
        while time.monotonic() < deadline:
            node = next((n for n in self.nodes()
                         if n.get("class") == "android.widget.Button"
                         and label in (n.get("text"), n.get("content-desc"))
                         and n.get("enabled") == "true"), None)
            if node is not None:
                self.tap_node(node)
                return
            time.sleep(0.3)
        raise AssertionError(f"Brak aktywnego przycisku: {label}")

    def wait_absent(self, label, timeout=30):
        deadline = time.monotonic() + timeout
        while self.find(label) is not None:
            assert time.monotonic() < deadline, f"Widok nie zmienił się po odpowiedzi: {label}"
            time.sleep(0.3)

    def field(self, label, value):
        node = self.wait(label)
        if node.get("class") != "android.widget.EditText":
            node = next(n for n in self.nodes() if n.get("class") == "android.widget.EditText"
                        and n.get("content-desc") == label)
        self.device(description=label, className="android.widget.EditText").set_text(value)

    def screenshot(self, name):
        (self.output / f"{name}.png").write_bytes(self.run("exec-out", "screencap", "-p"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8010/api/v1")
    parser.add_argument("--serial", default="emulator-5554")
    parser.add_argument("--game-id", required=True, help="Id gry utworzonej przez create_plock_demo.py")
    parser.add_argument("--adb", default=shutil.which("adb") or str(
        Path(os.environ.get("LOCALAPPDATA", "")) / "Android/Sdk/platform-tools/adb.exe"))
    parser.add_argument("--offline", action="store_true", help="Wyłącz sieć podczas pierwszego zadania i wznów aplikację")
    parser.add_argument("--resume", action="store_true", help="Kontynuuj próbę od bieżącego widoku")
    args = parser.parse_args()
    assert args.serial.startswith("emulator-"), "Test jest przeznaczony wyłącznie dla emulatora"
    base = args.api_url.rstrip("/")
    assert base.startswith(("http://127.0.0.1:", "http://localhost:")), "Wymagane jest lokalne API testowe"
    output = ROOT / ".cache/emulator" / args.serial
    output.mkdir(parents=True, exist_ok=True)
    android = Android(args.adb, args.serial, output)

    def api(method, path, body=None):
        request = Request(base + path, method=method,
                          headers={"Authorization": "Bearer " + os.environ.get("ADMIN_TOKEN", "dev"),
                                   "Content-Type": "application/json"},
                          data=json.dumps(body).encode() if body is not None else None)
        with urlopen(request, timeout=20) as response:
            return json.load(response)

    game = api("GET", f"/games/{args.game_id}")
    assert len(game["checkpoints"]) == 5
    assert sum(len(p["tasks"]) for p in game["checkpoints"]) == 25
    assert {p["place_name"] for p in game["checkpoints"]} == {p["place_name"] for p in POINTS}
    for permission in ("ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"):
        android.run("shell", "pm", "grant", PACKAGE, "android.permission." + permission)
    android.run("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "0")
    android.run("shell", "input", "keyevent", "224")
    android.run("shell", "wm", "dismiss-keyguard")
    android.run("shell", "settings", "put", "system", "screen_off_timeout", "1800000")
    android.run("shell", "am", "start", "-n", PACKAGE + "/.MainActivity")

    state_file = output / "state.json"
    if args.resume:
        state = json.loads(state_file.read_text())
        lobby = state["lobby"]
    else:
        lobby = api("POST", f"/games/{args.game_id}/lobbies")
        state = {"lobby": lobby, "answered": [], "discovered": [], "offline_checked": False}
        state_file.write_text(json.dumps(state), encoding="utf-8")
        nodes = android.nodes()
        if android.find("Dołącz do kolejnej gry", nodes) is not None:
            android.tap("Dołącz do kolejnej gry")
        android.field("Kod lobby", lobby["join_code"])
        android.field("Nazwa drużyny", "Emulator " + args.serial.split("-")[-1])
        android.tap("Gość")
        android.tap("Dołącz")
        android.wait(game["title"])
        # Rejestracja i rozpoczęcie trasy również przechodzą przez interfejs.
        for _ in range(5):
            if android.find("Zapisz ustawienia") is not None:
                break
            android.run("shell", "input", "swipe", "540", "1850", "540", "650", "350")
        android.field("Długość trasy (1–5 punktów)", "5")
        android.tap("Zapisz ustawienia")
        api("POST", f"/lobbies/{lobby['id']}/start")
        android.tap("Rozpocznij grę")
        android.wait("Potwierdź miejsce")

    def save():
        state_file.write_text(json.dumps(state), encoding="utf-8")

    try:
        for _ in range(300):
            nodes = android.nodes()
            if android.find("Koniec gry", nodes) is not None:
                break
            if android.find("Zakończ i wyślij", nodes) is not None:
                android.screenshot("local-finish")
                android.tap("Zakończ i wyślij")
                android.wait("Koniec gry")
                break
            if android.find("Potwierdź miejsce", nodes) is not None:
                text = " ".join(n.get("text", "") for n in nodes)
                point = next(p for p in POINTS if f"{p['lat']:.5f}, {p['lng']:.5f}" in text)
                android.run("emu", "geo", "fix", point["lng"], point["lat"])
                # Ponów kliknięcie, jeśli akurat rozpoczął się okresowy sync.
                for attempt in range(40):
                    visible = android.nodes()
                    if android.find(point["tasks"][0]["prompt"], visible) is not None:
                        break
                    button = next((n for n in visible if n.get("class") == "android.widget.Button"
                                   and n.get("content-desc") == "Potwierdź miejsce"
                                   and n.get("enabled") == "true"), None)
                    if button is not None and attempt % 3 == 0:
                        android.tap_node(button)
                    # Nowy pomiar również po rozpoczęciu nasłuchu GPS.
                    android.run("emu", "geo", "fix", point["lng"], point["lat"])
                    time.sleep(0.5)
                android.wait(point["tasks"][0]["prompt"])
                state["discovered"].append(point["place_name"])
                save()
                print("GPS:", point["place_name"], flush=True)
                continue
            task = next((t for p in POINTS for t in p["tasks"]
                         if android.find(t["prompt"], nodes) is not None), None)
            if task:
                if args.offline and not state["offline_checked"]:
                    score_before_offline = api("GET", f"/lobbies/{lobby['id']}/teams")["data"][0]["score"]
                    android.run("shell", "svc", "wifi", "disable")
                    android.run("shell", "svc", "data", "disable")
                    time.sleep(2)
                config = task["task_config"]
                if task["task_type"] == "text_input":
                    android.field("Odpowiedź", config["accepted_answers"][0])
                else:
                    correct = config.get("correct_option_ids", [config.get("correct_option_id")])
                    for option in config["options"]:
                        if option["id"] in correct:
                            android.tap(option["label"])
                android.tap("Potwierdź odpowiedź")
                android.wait_absent(task["prompt"])
                state["answered"].append(task["prompt"])
                save()
                print(f"Odpowiedź {len(state['answered'])}/25:", task["prompt"], flush=True)
                if args.offline and not state["offline_checked"]:
                    assert api("GET", f"/lobbies/{lobby['id']}/teams")["data"][0]["score"] == score_before_offline
                    android.screenshot("offline-answer")
                    android.run("shell", "am", "force-stop", PACKAGE)
                    android.run("shell", "am", "start", "-n", PACKAGE + "/.MainActivity")
                    android.wait("Potwierdź odpowiedź")
                    assert android.find(task["prompt"]) is None, "Restart zgubił odpowiedź zapisaną offline"
                    android.screenshot("offline-restart")
                    android.run("shell", "svc", "wifi", "enable")
                    android.run("shell", "svc", "data", "enable")
                    state["offline_checked"] = True
                    save()
                continue
            for label in ("Następny punkt", "Przejdź do podsumowania"):
                if android.find(label, nodes) is not None:
                    android.tap(label)
                    android.wait_absent(label)
                    break
            else:
                time.sleep(1)
        android.wait("Koniec gry")
        android.screenshot("official-finish")
        teams = api("GET", f"/lobbies/{lobby['id']}/teams")["data"]
        team = teams[0]
        assert team["play_status"] == "finished", team
        assert team["score"] == 150, team
        assert len(set(state["answered"])) == 25, state
        assert len(set(state["discovered"])) == 5, state
        assert android.find("150 pkt") is not None
        report = {"device": args.serial, "lobby_id": lobby["id"], "team_id": team["id"],
                  "tasks": 25, "gps_points": 5, "score": team["score"],
                  "offline_restart": state["offline_checked"], "status": "passed"}
        (output / "result.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(json.dumps(report), flush=True)
    except BaseException:
        android.screenshot("failure")
        raise
    finally:
        if args.offline:
            android.run("shell", "svc", "wifi", "enable")
            android.run("shell", "svc", "data", "enable")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
