"""
UNIFIX - AI Classification Engine
Enhanced: comprehensive keywords, spell correction, overlap rules, priority logic.
"""

import re
from typing import Tuple, List, Dict


# ─────────────────────────────────────────────────────────────────────────────
# SPELL CORRECTION DICTIONARY
# ─────────────────────────────────────────────────────────────────────────────

SPELL_MAP = {
    "wfi": "wifi", "wify": "wifi", "wifii": "wifi", "wii-fi": "wi-fi",
    "w-fi": "wi-fi", "wi fi": "wi-fi", "wiifi": "wifi",
    "netwrk": "network", "netork": "network", "internett": "internet",
    "intrenet": "internet", "iternet": "internet",
    "projetor": "projector", "projectr": "projector", "pojector": "projector",
    "computr": "computer", "comuter": "computer", "coputer": "computer",
    "prnter": "printer", "printr": "printer",
    "faan": "fan",
    "a.c": "ac", "a/c": "ac",
    "elecricity": "electricity", "electrity": "electricity",
    "eletric": "electric", "electrc": "electric",
    "ligth": "light", "lihgt": "light",
    "plumign": "plumbing",
    "wter": "water", "watr": "water",
    "leakge": "leakage", "lekage": "leakage",
    "bathrom": "bathroom", "bathrm": "bathroom", "washrom": "washroom",
    "buss": "bus", "buse": "bus",
    "hostle": "hostel", "hostal": "hostel",
    "mees": "mess", "mes": "mess",
    "fd": "food", "fod": "food",
    "librry": "library", "libray": "library",
    "sprots": "sports", "spors": "sports",
    "crikct": "cricket", "crickt": "cricket",
    "footbal": "football", "fottball": "football",
    "gim": "gym",
    "brokn": "broken", "brken": "broken",
    "notworking": "not working", "nt working": "not working",
    "smeel": "smell", "smel": "smell",
    "pset": "pest",
    "cockroch": "cockroach", "cocroach": "cockroach",
}


# ─────────────────────────────────────────────────────────────────────────────
# DEPARTMENT KEYWORD RULES
# ─────────────────────────────────────────────────────────────────────────────

DEPARTMENT_RULES: Dict[str, List[str]] = {
    "IT/KM": [
        "wi-fi", "wifi", "network", "projector", "computer", "software", "printer",
        "smartboard", "virus", "keyboard", "cable", "cursor", "lab", "scanner",
        "internet", "dead zone", "bandwidth", "slow internet", "router",
        "display screen", "mouse", "malware", "system not starting",
        "audio system", "microphone", "server down", "data loss",
        "login issue", "portal not working", "server", "it", "tech",
        "technology", "website", "portal", "email", "password", "account",
        "login", "access", "laptop", "hardware", "system", "monitor",
        "display", "not_working",
    ],
    "CLM": [
        "tube light", "switchboard", "ceiling fan", "fan", "wall fan", "ac",
        "power socket", "carpentry", "desk", "window frame", "lift",
        "water cooler", "plumbing", "flush", "washbasin", "drainage",
        "pipeline", "light not working", "electricity", "wiring",
        "broken bench", "water leakage", "foul smell", "broken door",
        "handle missing", "elevator", "overcooling", "tap leaking",
        "paint peeling", "seepage", "short circuit", "generator",
        "power cut", "garbage", "campus", "classroom", "washroom", "chair",
        "water leak", "ceiling", "building", "wall", "door", "window",
        "floor", "maintenance", "roof", "pipe", "water", "room",
        "accommodation", "dormitory", "dorm",
    ],
    "Sports": [
        "lawn tennis", "football", "cricket", "basketball", "gym", "first-aid",
        "equipment", "rusted equipment", "ground", "court", "badminton",
        "volleyball", "treadmill", "dumbbell", "sports kit", "playing field",
        "uneven surface", "cracked court", "sports complex",
        "worn out equipment", "locker", "swimming pool", "table tennis",
        "sports", "gymnasium", "stadium",
    ],
    "Hostel": [
        "hostel room", "bed", "water leakage in hostel", "pest", "hot water",
        "door lock", "hostel corridor", "unclean", "room cleaning",
        "drinking water", "study table", "dirty bathroom", "insect",
        "mosquito", "window latch", "overcrowding hostel", "warden", "hostel",
        "visitor pass", "security guard",
    ],
    "Transport": [
        "bus", "seat", "handrail", "ventilation", "bus lights", "breakdown",
        "overcrowding", "driver", "late arrival", "bus route", "bus timing",
        "bus pass", "rash driving", "bus cleanliness", "bus smell",
        "emergency exit", "ac bus", "bus step", "vehicle", "transport",
        "shuttle", "cab", "parking", "route", "schedule",
    ],
    "Library": [
        "charging point", "charging socket", "library",
        "book not available", "book damaged", "reading room", "catalogue",
        "seating", "noise in library", "late fine", "journal", "e-resources",
        "library card", "librarian", "overcrowded library",
    ],
    "Mess": [
        "food", "hygiene", "plates", "glasses", "pest", "smell", "handwash",
        "sanitation", "mess table", "spilled food", "stale food",
        "undercooked", "menu", "portion size", "water quality",
        "drinking water", "flies in mess", "cockroach", "utensils dirty",
        "mess timing", "food quality", "canteen", "veg", "non-veg",
    ],
}

# Tie-break order when an issue matches multiple departments with equal strength.
# Lower index means higher preference.
DEPARTMENT_PRIORITY = [
    "CLM",
    "Hostel",
    "IT/KM",
    "Mess",
    "Transport",
    "Library",
    "Sports",
]


OVERLAP_RULES = {
    "pest": {
        "Hostel": ["hostel", "room", "bed", "bathroom"],
        "Mess":   ["food", "mess", "canteen"],
    },
    "water leakage": {
        "Hostel": ["hostel", "room"],
        "CLM":    ["classroom", "block", "campus"],
    },
    "lift": {
        "Hostel": ["hostel"],
        "CLM":    ["classroom", "building"],
    },
    "smell": {
        "Mess":      ["food", "mess"],
        "Hostel":    ["hostel", "bathroom"],
        "Transport": ["bus"],
        "CLM":       ["campus", "drainage"],
    },
    "drinking water": {
        "Hostel": ["hostel", "room"],
        "Mess":   ["mess", "canteen", "food"],
        "CLM":    ["classroom", "campus"],
    },
}


PRIORITY_RULES: Dict[str, List[str]] = {
    "High": [
        "fire", "short circuit", "electric shock", "sparking", "leaking",
        "water leakage", "water leak", "gas leak", "server down", "power cut", "power outage",
        "accident", "injury", "breakdown", "flood", "flooding", "smoke",
        "gas", "unsafe", "hazard", "dangerous", "danger", "burning", "burst",
        "sewage", "contaminated", "emergency", "urgent", "critical", "severe",
    ],
    "Medium": [
        "wifi", "wi-fi", "internet", "network", "projector", "printer",
        "computer", "server", "lab", "classroom", "exam", "seminar",
        "ac", "air conditioner", "broken", "not working", "not_working",
        "failure", "software", "hardware", "display", "monitor", "keyboard",
        "pest", "dirty", "unclean", "overcrowding", "slow internet",
    ],
    "Low": [
        "bench", "paint", "painting", "noisy", "noise", "slow", "comfort",
        "minor", "small", "suggestion", "request", "improve",
        "cosmetic", "furniture", "decoration", "beautify",
    ],
}


# Contextual scoring terms for an advanced, explainable priority model.
HIGH_RISK_TERMS = {
    "fire", "short circuit", "electric shock", "sparking", "gas leak", "smoke",
    "hazard", "danger", "dangerous", "unsafe", "sewage", "contaminated",
    "flood", "flooding", "accident", "injury", "server down", "power outage",
    "power cut", "burst", "emergency", "leak", "leaking", "water leak", "water leakage",
}

MEDIUM_RISK_TERMS = {
    "broken", "not_working", "failure",
    "ac", "wifi", "wi-fi", "network", "internet", "projector", "printer",
    "computer", "software", "hardware", "dirty", "unclean", "pest",
}

LOW_RISK_TERMS = {
    "suggestion", "request", "minor", "small", "cosmetic", "paint", "decoration",
    "beautify", "comfort", "noisy", "noise",
}

URGENCY_AMPLIFIERS = {
    "urgent", "immediately", "asap", "critical", "severe", "right now", "emergency",
}

WIDE_IMPACT_TERMS = {
    "whole", "entire", "complete", "all", "everyone", "many", "multiple", "block",
    "hostel", "mess", "canteen", "campus", "classroom", "floor",
}


def _spell_correct(text: str) -> str:
    for wrong, correct in SPELL_MAP.items():
        try:
            text = re.sub(r'\b' + re.escape(wrong) + r'\b', correct, text)
        except Exception:
            text = text.replace(wrong, correct)
    return text


def preprocess(text: str) -> str:
    text = text.lower().strip()
    text = _spell_correct(text)
    text = text.replace("wifi", "wi-fi")
    text = text.replace("not working", "not_working")
    text = re.sub(r'[^a-z0-9\s\-_]', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def extract_keywords(text: str) -> List[str]:
    normalized = preprocess(text)
    found = []
    for priority_list in PRIORITY_RULES.values():
        for kw in priority_list:
            if kw in normalized and kw not in found:
                found.append(kw)
    for dept_list in DEPARTMENT_RULES.values():
        for kw in dept_list:
            if kw in normalized and kw not in found:
                found.append(kw)
    return found[:10]


def _keyword_score(text: str, keywords: List[str]) -> int:
    score = 0
    for kw in keywords:
        if kw in text:
            score += 2 if len(kw.split()) > 1 else 1
    return score


def _get_overlapping_keywords(text: str) -> List[str]:
    return [kw for kw in OVERLAP_RULES if kw in text]


def _resolve_overlap(text: str, keyword: str):
    scores = {
        dept: sum(1 for w in words if w in text)
        for dept, words in OVERLAP_RULES[keyword].items()
    }
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else None


def classify_priority(text: str) -> Tuple[str, str]:
    normalized = preprocess(text)

    score = 0
    reasons = []

    matched_high = [kw for kw in HIGH_RISK_TERMS if kw in normalized]
    matched_medium = [kw for kw in MEDIUM_RISK_TERMS if kw in normalized]
    matched_low = [kw for kw in LOW_RISK_TERMS if kw in normalized]
    matched_urgency = [kw for kw in URGENCY_AMPLIFIERS if kw in normalized]
    matched_impact = [kw for kw in WIDE_IMPACT_TERMS if kw in normalized]

    score += 5 * len(matched_high)
    score += 2 * len(matched_medium)
    score += 2 * len(matched_urgency)
    score += 1 * min(len(matched_impact), 2)
    score -= 1 * len(matched_low)

    # Combo rules: leak + electrical context is HIGH severity.
    if ("water leak" in normalized or "water leakage" in normalized or "leaking" in normalized):
        if any(k in normalized for k in ("switchboard", "electric", "wire", "socket", "short circuit")):
            score += 6
            reasons.append("Leak near electrical context")
        elif any(k in normalized for k in ("hostel", "mess", "canteen", "bathroom", "ceiling", "room")):
            score += 2
            reasons.append("Leak in occupied service area")

    # If nothing meaningful matched, keep low.
    if score >= 6:
        reason = "High-risk indicators detected"
        if matched_high:
            reason += f": {', '.join(matched_high[:3])}"
        if reasons:
            reason += f"; {', '.join(reasons)}"
        return "High", reason + "."

    if score >= 2:
        reason_parts = []
        if matched_medium:
            reason_parts.append(f"Service-impact keywords: {', '.join(matched_medium[:3])}")
        if matched_urgency:
            reason_parts.append(f"Urgency words: {', '.join(matched_urgency[:2])}")
        if reasons:
            reason_parts.append(", ".join(reasons))
        reason = "; ".join(reason_parts) if reason_parts else "Operational issue detected"
        return "Medium", reason + "."

    return "Low", "No critical or service-impact indicators detected. Assigned LOW priority."


def classify_department(text: str) -> Tuple[str, float]:
    clean = preprocess(text)

    # Overlap resolution
    for kw in _get_overlapping_keywords(clean):
        dept = _resolve_overlap(clean, kw)
        if dept:
            return dept, 0.9

    # Keyword scoring
    scores: Dict[str, int] = {}
    for dept, keywords in DEPARTMENT_RULES.items():
        score = _keyword_score(clean, keywords)
        if score > 0:
            scores[dept] = score

    if not scores:
        return "Choose Department", 0.0

    sorted_scores = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    best, best_score = sorted_scores[0]
    second_score = sorted_scores[1][1] if len(sorted_scores) > 1 else 0

    total_matches = sum(scores.values())

    if best_score == 0:
        return "Choose Department", 0.1

    if len(sorted_scores) > 1 and best_score - second_score < 1:
        tied = [dept for dept, score in sorted_scores if score == best_score]
        chosen = min(
            tied,
            key=lambda d: DEPARTMENT_PRIORITY.index(d) if d in DEPARTMENT_PRIORITY else len(DEPARTMENT_PRIORITY),
        )
        confidence = round(best_score / max(total_matches, 1), 2)
        # Penalize confidence a bit in tie scenarios because the decision used priority policy.
        return chosen, max(0.1, round(confidence * 0.85, 2))

    confidence = round(best_score / total_matches, 2)
    return best, confidence


def analyze_issue(description: str) -> Dict:
    if not description or len(description.strip().split()) <= 1:
        return {
            "priority":             "Low",
            "department_name":      "Choose Department",
            "keywords":             "",
            "reason":               "Description too vague to classify.",
            "confidence":           0.0,
            "needs_dept_selection": True,
        }

    keywords         = extract_keywords(description)
    priority, reason = classify_priority(description)
    dept_name, conf  = classify_department(description)

    return {
        "priority":             priority,
        "department_name":      dept_name,
        "keywords":             ", ".join(keywords),
        "reason":               reason,
        "confidence":           conf,
        "needs_dept_selection": dept_name == "Choose Department",
    }
