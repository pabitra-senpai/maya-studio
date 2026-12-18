"""Shared backend state and validation for every API surface."""

from __future__ import annotations

import os
import re

from .config import (
    LANGUAGES,
    MAX_FRAMES,
    SEED_MAX,
    VOICES,
    VOICE_NAME_MAX,
)
from .engine import Engine


def _flag(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


def _seats() -> int:
    try:
        return max(1, min(32, int(os.getenv("MAX_SEATS", "1"))))
    except ValueError:
        return 1


MOCK = _flag("MOCK")
MAX_SEATS = _seats()
API_KEY = os.getenv("API_KEY") or None
_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
ALLOWED_ORIGINS = [item.strip() for item in _origins.split(",") if item.strip()] or ["*"]

engine = Engine(mock=MOCK, max_seats=MAX_SEATS)
VOICE_NAME_RE = re.compile(rf"^[A-Za-z0-9_-]{{1,{VOICE_NAME_MAX}}}$")


class ApiError(Exception):
    """A safe, client-facing error with a code, message and next step."""

    def __init__(self, status: int, code: str, message: str, hint: str = "") -> None:
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint


def validate_lang(lang: str) -> str:
    """Reject language codes outside the verified model roster."""
    if lang not in LANGUAGES:
        raise ApiError(
            400,
            "unsupported_language",
            f"'{lang}' is not supported by Maya 2 Native.",
            f"Use one of: {', '.join(LANGUAGES)}.",
        )
    return lang


def validate_voice(voice: str) -> str:
    """Accept built-in voices case-insensitively plus registered clones."""
    voice = voice.strip()
    if not voice or not engine.is_known_voice(voice):
        raise ApiError(
            400,
            "unknown_voice",
            f"'{voice or '(empty)'}' is not an available voice.",
            "Call GET /voices for the roster, or POST /clone to add your own.",
        )
    return voice


def validate_sampling(values: dict) -> dict:
    """Validate the engine's documented per-call sampling overrides."""
    result: dict = {}
    for key, limit in (("seed", SEED_MAX), ("top_k", 2048), ("max_frames", MAX_FRAMES)):
        if key in values and values[key] is not None:
            value = values[key]
            if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= limit:
                raise ApiError(400, "invalid_sampling", f"'{key}' must be an integer in 0..{limit}.", "Check the value.")
            result[key] = value
    if "temperature" in values and values["temperature"] is not None:
        value = values["temperature"]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0.1 <= value <= 1.5:
            raise ApiError(400, "invalid_sampling", "'temperature' must be between 0.1 and 1.5.", "Check the value.")
        result["temperature"] = float(value)
    if "top_p" in values and values["top_p"] is not None:
        value = values["top_p"]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 < value <= 1:
            raise ApiError(400, "invalid_sampling", "'top_p' must be greater than 0 and at most 1.", "Check the value.")
        result["top_p"] = float(value)
    if "repetition_penalty" in values and values["repetition_penalty"] is not None:
        value = values["repetition_penalty"]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 5:
            raise ApiError(400, "invalid_sampling", "'repetition_penalty' must be between 0 and 5.", "Check the value.")
        result["repetition_penalty"] = float(value)
    return result


def prepare_text(text: str, lang: str, normalize: bool) -> str:
    """Apply the bundled normalizer when requested; mock mode is a passthrough."""
    if not normalize or not text.strip():
        return text
    return engine.normalize_text(text, lang)
