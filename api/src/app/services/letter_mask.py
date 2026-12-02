def compute_letter_mask(place_name: str) -> str:
    words = [w for w in place_name.strip().split() if w]
    if not words:
        return ""

    parts: list[str] = []
    first = words[0]
    parts.append(first if len(first) <= 2 else first[:2])

    for word in words[1:]:
        if word:
            parts.append(word[0])

    return " ".join(parts)


def mask_for_checkpoint(place_name: str, letter_mask: str) -> str:
    custom = letter_mask.strip()
    if custom:
        return custom
    return compute_letter_mask(place_name)