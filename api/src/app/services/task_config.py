from typing import Any

from fastapi import HTTPException, status


def _fail(message: str, field: str = "task_config") -> None:
    raise HTTPException(
        status_code=422,
        detail={
            "error": {
                "code": "invalid_task_config",
                "message": message,
                "details": [{"field": field, "message": message, "code": "invalid_task_config"}],
            }
        },
    )


def _text(value: Any, field: str) -> str:
    if not isinstance(value, str) or not value.strip():
        _fail(f"{field} musi być niepustym tekstem.")
    return value.strip()


def _boolean(config: dict, field: str, default: bool) -> bool:
    value = config.get(field, default)
    if not isinstance(value, bool):
        _fail(f"{field} musi być wartością true albo false.")
    return value


def validate_task_config(task_type: str, config: dict[str, Any]) -> dict[str, Any]:
    match task_type:
        case "text_input":
            answers = config.get("accepted_answers")
            if not isinstance(answers, list) or not answers:
                _fail("Wymagana niepusta lista accepted_answers.")
            trim = _boolean(config, "trim", True)
            cleaned = [_text(answer, "accepted_answers") if trim else answer for answer in answers]
            if any(not isinstance(answer, str) or not answer.strip() for answer in cleaned):
                _fail("accepted_answers wymaga niepustych tekstów.")
            if not cleaned:
                _fail("accepted_answers nie może być puste.")
            return {
                "accepted_answers": cleaned,
                "case_sensitive": _boolean(config, "case_sensitive", False),
                "trim": trim,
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
                oid = _text(opt.get("id"), "id")
                label = _text(opt.get("label"), "label")
                if not oid or not label:
                    _fail("Każda opcja wymaga id i label.")
                if oid in ids:
                    _fail("Powtarzające się id opcji.")
                ids.add(oid)
                parsed.append({"id": oid, "label": label})
            correct = _text(config.get("correct_option_id"), "correct_option_id")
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
                oid = _text(opt.get("id"), "id")
                label = _text(opt.get("label"), "label")
                if not oid or not label:
                    _fail("Każda opcja wymaga id i label.")
                if oid in ids:
                    _fail("Powtarzające się id opcji.")
                ids.add(oid)
                parsed.append({"id": oid, "label": label})
            correct_ids = config.get("correct_option_ids")
            if not isinstance(correct_ids, list) or not correct_ids:
                _fail("correct_option_ids musi być niepuste.")
            correct_set = {_text(x, "correct_option_ids") for x in correct_ids}
            if not correct_set or not correct_set <= ids or len(correct_set) != len(correct_ids):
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
                pid = _text(pair.get("id"), "id")
                left = _text(pair.get("left"), "left")
                right = _text(pair.get("right"), "right")
                if not pid or not left or not right:
                    _fail("Każda para wymaga id, left i right.")
                if pid in ids:
                    _fail("Powtarzające się id par.")
                ids.add(pid)
                parsed_pairs.append({"id": pid, "left": left, "right": right})
            return {"pairs": parsed_pairs}
        case "photo_upload":
            return {
                "requires_admin_approval": _boolean(config, "requires_admin_approval", True),
                "allow_gallery": _boolean(config, "allow_gallery", True),
                "hint": config.get("hint", "") if isinstance(config.get("hint", ""), str) else _fail("hint musi być tekstem."),
            }
        case "gps_only":
            return {
                "auto_complete_on_enter": _boolean(config, "auto_complete_on_enter", True),
            }
        case _:
            _fail(f"Nieznany typ zadania: {task_type}.", "task_type")
