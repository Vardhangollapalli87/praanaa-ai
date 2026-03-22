LEVELS = {
    "RED":    {"color": "#E24B4A", "label": "Immediate -- life-threatening condition"},
    "ORANGE": {"color": "#D85A30", "label": "Urgent -- serious condition"},
    "YELLOW": {"color": "#EF9F27", "label": "Needs attention soon"},
    "GREEN":  {"color": "#1D9E75", "label": "Stable -- monitor patient"},
}


def classify(data: dict) -> dict:
    hr          = data.get("hr", 0)
    breathing   = data.get("breathing", "unknown")
    fallen      = data.get("fallen", False)
    eyes_closed = data.get("eyes_closed", False)

    signals_used = []

    # ── RED: immediate life threat ────────────────────────────
    if breathing == "absent":
        signals_used.append("breathing_absent")
        return _build("RED", 94, signals_used)

    if hr > 0 and hr < 45:
        signals_used.append("hr_critical_low")
        return _build("RED", 91, signals_used)

    if hr > 0 and hr > 150:
        signals_used.append("hr_critical_high")
        return _build("RED", 88, signals_used)

    if fallen and eyes_closed:
        signals_used.extend(["fallen", "eyes_closed"])
        return _build("RED", 89, signals_used)

    # ── ORANGE: serious ───────────────────────────────────────
    if hr > 0 and hr < 60:
        signals_used.append("hr_low")
        return _build("ORANGE", 82, signals_used)

    if breathing == "irregular":
        signals_used.append("breathing_irregular")
        return _build("ORANGE", 78, signals_used)

    if fallen:
        signals_used.append("fallen")
        return _build("ORANGE", 74, signals_used)

    # ── YELLOW: moderate concern ──────────────────────────────
    if hr > 0 and hr < 75:
        signals_used.append("hr_slightly_low")
        return _build("YELLOW", 65, signals_used)

    if eyes_closed:
        signals_used.append("eyes_closed")
        return _build("YELLOW", 60, signals_used)

    # ── GREEN: stable ─────────────────────────────────────────
    if hr >= 75:
        signals_used.append("hr_normal")
        return _build("GREEN", 88, signals_used)

    return _build("GREEN", 50, ["no_critical_signals"])


def _build(level: str, confidence: int, signals: list) -> dict:
    return {
        "level":       level,
        "label":       LEVELS[level]["label"],
        "color":       LEVELS[level]["color"],
        "confidence":  confidence,
        "signals_used": signals,
    }
