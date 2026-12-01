from typing import Any

from fastapi import HTTPException, status


def _fail(message: str, field: str = "task_config") -> None:
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={
            "error": {
                "code": "invalid_task_config",
                "message": message,
                "details": [{"field": field, "message": message, "code": "invalid_task_config"}],
            }
        },
    )


def validate_task_config(task_type: str, config: dict[str, Any]) -> dict[str, Any]:
    match task_type:
        case "text_input":
            answers = config.get("accepted_answers")
            if not isinstance(answers, list) or not answers:
                _fail("Wymagana niepusta lista accepted_answers.")
            cleaned = [str(a).strip() for a in answers if str(a).strip()]
            if not cleaned:
                _fail("accepted_answers nie może być puste.")
            return {
                "accepted_answers": cleaned,
                "case_sensitive": bool(config.get("case_sensitive", False)),
                "trim": bool(config.get("trim", True)),
            }
        case "single_choice":
            options = config.get("options")
            if not isinstance(options, list) or len(options) < 2 or len(options) > 12:
                _fail("Wymagane od 2 do 12 opcji.")
            parsed: list[dict[str, str]] = []
            ids: set[str] = set()
            for opt in options:
                if not isinstance(opt, dict):
                    _fail("Opcja musi być obiektem.")
                oid = str(opt.get("id", "")).strip()
                label = str(opt.get("label", "")).strip()
                if not oid or not label:
                    _fail("Każda opcja wymaga id i label.")
                if oid in ids:
                    _fail("Powtarzające się id opcji.")
                ids.add(oid)
                parsed.append({"id": oid, "label": label})
            correct = str(config.get("correct_option_id", "")).strip()
            if correct not in ids:
                _fail("correct_option_id musi wskazywać istniejącą opcję.")
            return {"options": parsed, "correct_option_id": correct}
        case "multi_choice":
            options = config.get("options")
            if not isinstance(options, list) or len(options) < 2 or len(options) > 12:
                _fail("Wymagane od 2 do 12 opcji.")
            parsed = []
            ids: set[str] = set()
            for opt in options:
                if not isinstance(opt, dict):
                    _fail("Opcja musi być obiektem.")
                oid = str(opt.get("id", "")).strip()
                label = str(opt.get("label", "")).strip()
                if not oid or not label:
                    _fail("Każda opcja wymaga id i label.")
                if oid in ids:
                    _fail("Powtarzające się id opcji.")
                ids.add(oid)
                parsed.append({"id": oid, "label": label})
            correct_ids = config.get("correct_option_ids")
            if not isinstance(correct_ids, list) or not correct_ids:
                _fail("correct_option_ids musi być niepuste.")
            correct_set = {str(x).strip() for x in correct_ids if str(x).strip()}
            if not correct_set <= ids:
                _fail("correct_option_ids musi być podzbiorem opcji.")
            scoring = config.get("scoring", "all_or_nothing")
            if scoring != "all_or_nothing":
                _fail("Dozwolony jest wyłącznie scoring all_or_nothing.")
            return {
                "options": parsed,
                "correct_option_ids": sorted(correct_set),
                "scoring": "all_or_nothing",
            }
        case "matching":
            pairs = config.get("pairs")
            if not isinstance(pairs, list) or len(pairs) < 2 or len(pairs) > 8:
                _fail("Wymagane od 2 do 8 par.")
            parsed_pairs = []
            ids: set[str] = set()
            for pair in pairs:
                if not isinstance(pair, dict):
                    _fail("Para musi być obiektem.")
                pid = str(pair.get("id", "")).strip()
                left = str(pair.get("left", "")).strip()
                right = str(pair.get("right", "")).strip()
                if not pid or not left or not right:
                    _fail("Każda para wymaga id, left i right.")
                if pid in ids:
                    _fail("Powtarzające się id par.")
                ids.add(pid)
                parsed_pairs.append({"id": pid, "left": left, "right": right})
            return {"pairs": parsed_pairs}
        case "photo_upload":
            return {
                "requires_admin_approval": bool(
                    config.get("requires_admin_approval", True)
                ),
                "allow_gallery": bool(config.get("allow_gallery", True)),
                "hint": str(config.get("hint", "")),
            }
        case "gps_only":
            return {
                "auto_complete_on_enter": bool(
                    config.get("auto_complete_on_enter", True)
                ),
            }
        case _:
            _fail(f"Nieznany typ zadania: {task_type}.", "task_type")