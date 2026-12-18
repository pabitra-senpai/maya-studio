"""Verified, static configuration for the Maya Studio backend.

Source: the official Maya 2 Native model card, read 2026-12-18.
See docs/model-notes.md for the full verification record.
"""

from __future__ import annotations

MODEL_ID = "maya-research/maya2-native"
SAMPLE_RATE = 24_000
VERSION = "1.0.0"

# 11 Indian languages + English. Order drives the UI (Bengali first there).
LANGUAGES: dict[str, str] = {
    "as": "Assamese",
    "bn": "Bengali",
    "en": "English",
    "gu": "Gujarati",
    "hi": "Hindi",
    "kn": "Kannada",
    "ml": "Malayalam",
    "mr": "Marathi",
    "or": "Odia",
    "pa": "Punjabi",
    "ta": "Tamil",
    "te": "Telugu",
}

VOICES: dict[str, str] = {
    "Ahana": "Young female, bright and youthful",
    "Vaidehi": "Adult female, calm and gentle",
    "Malini": "Mature female, steady narrator",
    "Charvi": "Young female, energetic and upbeat",
    "Jahnavi": "Adult female, warm and friendly",
    "Anirban": "Adult male, steady narrator",
    "Nakul": "Young male, bright and youthful",
    "Vasant": "Mature male, steady narrator",
    "Siddhant": "Adult male, clear and professional",
    "Satvik": "Young male, warm and friendly",
    "Abhay": "Adult male, natural conversational style",
    "Nivedita": "Adult female, natural conversational style",
    "Ishwari": "Adult female, natural conversational style",
    "Ritvik": "Adult male, natural conversational style",
    "Vrinda": "Young female, natural conversational style",
    "Sreekar": "Adult male, natural conversational style",
    "Kayal": "Adult female, natural conversational style",
    "Shaunak": "Young male, natural conversational style",
    "Akshat": "Adult male, natural conversational style",
    "Tanushree": "Adult female, natural conversational style",
}

# Voices with at least one hour of training audio per language (model card table).
VOICE_LANGS: dict[str, str] = {
    'Ahana': 'bn en gu hi kn ml mr or pa ta te',
    'Vaidehi': 'bn en gu hi kn ml mr or pa ta te',
    'Malini': 'bn en gu hi kn ml mr or pa ta te',
    'Charvi': 'bn en gu hi kn ml mr or pa ta te',
    'Jahnavi': 'bn en gu hi kn ml mr or ta te',
    'Anirban': 'bn en gu hi kn ml mr or pa ta te',
    'Nakul': 'bn en gu hi kn ml mr or pa ta te',
    'Vasant': 'bn en gu hi kn ml mr or ta te',
    'Siddhant': 'bn en gu hi kn ml mr or pa ta te',
    'Satvik': 'bn en gu hi kn ml mr or pa ta te',
    'Abhay': 'en hi', 'Nivedita': 'en hi', 'Ishwari': 'hi', 'Ritvik': 'hi',
    'Vrinda': 'hi', 'Sreekar': 'en hi te', 'Kayal': 'en ta',
    'Shaunak': 'en hi', 'Akshat': 'en hi', 'Tanushree': 'en hi',
}

MAX_TEXT_CHARS = 4_000  # reference server allows 4000
MAX_AUDIO_BYTES = 12 * 1024 * 1024
MIN_REF_SECONDS = 3.0
MAX_REF_SECONDS = 10.0
VOICE_NAME_MAX = 32
MAX_FRAMES = 1500
SEED_MAX = 2**63 - 1
