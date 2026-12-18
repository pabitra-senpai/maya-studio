"""FastAPI service exposing Maya 2 Native to the Maya Studio web app.

Run from the repository root:
    python -m uvicorn backend.server:app --host 0.0.0.0 --port 8000

Set MOCK=1 for a dependency-free synthetic-tone server (clearly labelled).
"""

from __future__ import annotations

import logging
import os
import re
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Iterator

from fastapi import Depends, FastAPI, File, Form, Header, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse
from fastapi.routing import APIRouter
from pydantic import BaseModel

from .audio import wav_duration, waveform_to_wav
from .config import (
    LANGUAGES,
    MAX_AUDIO_BYTES,
    MAX_REF_SECONDS,
    MAX_TEXT_CHARS,
    MIN_REF_SECONDS,
    SAMPLE_RATE,
    VERSION,
    VOICES,
    VOICE_NAME_MAX,
)
from .engine import Engine, ModelNotLoadedError

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("maya_studio.server")

MOCK = os.getenv("MOCK", "").strip().lower() in {"1", "true", "yes", "on"}
API_KEY = os.getenv("API_KEY") or None
_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
ALLOWED_ORIGINS = [item.strip() for item in _origins.split(",") if item.strip()] or ["*"]

engine = Engine(mock=MOCK)
router = APIRouter()
VOICE_NAME_RE = re.compile(rf"^[A-Za-z0-9_-]{{1,{VOICE_NAME_MAX}}}$")


class ApiError(Exception):
    """A safe, client-facing error with a code, message and next step."""

    def __init__(self, status: int, code: str, message: str, hint: str = "") -> None:
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint


class TTSRequest(BaseModel):
    """Text-to-speech request body. Extra checks live in ``validate_request``."""

    text: str
    lang: str
    voice: str = "Ahana"
    normalize: bool = True


def validate_request(request: TTSRequest) -> tuple[str, str, str]:
    """Return (text, lang, voice) or raise a clean, client-facing error.

    Kept outside Pydantic so behaviour is identical on v1 and v2.
    """
    text = (request.text or "").strip()
    if not text:
        raise ApiError(422, "empty_text", "The text to speak is empty.", "Type a sentence first.")
    if len(text) > MAX_TEXT_CHARS:
        raise ApiError(
            422,
            "text_too_long",
            f"The text is {len(text)} characters; the limit is {MAX_TEXT_CHARS}.",
            "Split long text into smaller requests.",
        )
    return text, validate_lang(request.lang), validate_voice(request.voice)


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


def require_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
    """Optional shared-secret check. Off unless API_KEY is set."""
    if API_KEY and x_api_key != API_KEY:
        raise ApiError(
            401,
            "unauthorized",
            "Invalid or missing API key.",
            "Send the configured key in the X-API-Key header.",
        )


@asynccontextmanager
async def lifespan(_: FastAPI) -> Iterator[None]:
    engine.load()
    yield
    engine.close()


app = FastAPI(
    title="Maya Studio API",
    description="Free wrapper around Maya 2 Native (Apache-2.0, Maya Research).",
    version=VERSION,
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status,
        content={"error": {"code": exc.code, "message": exc.message, "hint": exc.hint}},
    )


@app.exception_handler(ModelNotLoadedError)
async def model_error_handler(_: Request, exc: ModelNotLoadedError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={
            "error": {
                "code": "model_not_ready",
                "message": str(exc),
                "hint": "Wait for /health to report ok, or re-run the notebook setup cell.",
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    location = ".".join(str(part) for part in first.get("loc", [])[1:]) or "body"
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "invalid_request",
                "message": f"Invalid '{location}': {first.get('msg', 'check the value')}.",
                "hint": "See the request format documented at /docs.",
            }
        },
    )


@app.exception_handler(Exception)
async def unexpected_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "internal_error",
                "message": "Something went wrong on the server.",
                "hint": "Check the notebook logs, then re-run the setup cell.",
            }
        },
    )


@router.get("/health")
def health() -> JSONResponse:
    """Report readiness, device and whether MOCK mode is active."""
    ready = engine.loaded
    payload = {
        "status": "ok" if ready else "degraded",
        "model_loaded": ready,
        "device": engine.device,
        "mode": "mock" if engine.mock else "live",
        "model": "maya-research/maya2-native",
        "sample_rate": SAMPLE_RATE,
        "version": VERSION,
    }
    if engine.error:
        payload["detail"] = engine.error
    return JSONResponse(status_code=200 if ready else 503, content=payload)


@router.get("/voices")
def voices() -> dict[str, object]:
    """List the 20 built-in voices, session clones and 12 languages."""
    items = [{"name": name, "profile": profile} for name, profile in VOICES.items()]
    for name in sorted(engine._registered):  # noqa: SLF001 - session registry
        if name.title() not in VOICES:
            items.append({"name": name, "profile": "Your voice (this session)"})
    return {
        "voices": items,
        "languages": [{"code": code, "name": name} for code, name in LANGUAGES.items()],
        "sample_rate": SAMPLE_RATE,
        "clone_supported": True,
    }


@router.post("/tts")
def tts(request: TTSRequest) -> Response:
    """Synthesize speech and return a canonical WAV file."""
    text, lang, voice = validate_request(request)
    waveform = engine.generate(text, lang, voice, request.normalize)
    return Response(
        content=waveform_to_wav(waveform, SAMPLE_RATE),
        media_type="audio/wav",
        headers={
            "Content-Disposition": 'inline; filename="maya-speech.wav"',
            "X-Maya-Mock": "1" if engine.mock else "0",
        },
    )


@router.post("/tts/stream")
def tts_stream(request: TTSRequest) -> StreamingResponse:
    """Stream raw s16le PCM chunks (24 kHz, mono) as they are generated."""

    text, lang, voice = validate_request(request)
    if not engine.loaded:
        raise ApiError(503, "model_not_ready", "The model is not ready yet.", "Check /health.")

    def chunks() -> Iterator[bytes]:
        try:
            yield from engine.stream_pcm(text, lang, voice, request.normalize)
        except Exception:  # noqa: BLE001 - cannot change status mid-stream
            logger.exception("Streaming failed")

    return StreamingResponse(
        chunks(),
        media_type="audio/pcm",
        headers={
            "X-Sample-Rate": str(SAMPLE_RATE),
            "X-Channels": "1",
            "X-Sample-Width": "2",
            "X-Maya-Mock": "1" if engine.mock else "0",
        },
    )


@router.post("/clone")
async def clone(
    audio: Annotated[UploadFile, File()],
    ref_text: Annotated[str, Form()],
    lang: Annotated[str, Form()],
    voice: Annotated[str, Form()],
    consent: Annotated[bool, Form()] = False,
) -> dict[str, object]:
    """Register a 3–10 s reference clip as a voice for this session."""
    lang = validate_lang(lang)
    voice = voice.strip()
    if not VOICE_NAME_RE.fullmatch(voice):
        raise ApiError(
            400,
            "invalid_voice_name",
            "Voice names must be 1–32 letters, digits, '-' or '_'.",
            "Try a short name like 'my_voice'.",
        )
    if voice.lower() in {name.lower() for name in VOICES}:
        raise ApiError(
            400,
            "reserved_voice_name",
            "That name belongs to a built-in voice.",
            "Choose a different name for your cloned voice.",
        )
    if len(ref_text.strip()) < 2:
        raise ApiError(
            400,
            "missing_transcript",
            "The exact transcript of the reference audio is required.",
            "Type what is spoken in the clip, then try again.",
        )
    if not consent:
        raise ApiError(
            403,
            "consent_required",
            "You must confirm you own or have permission to clone this voice.",
            "Tick the consent box before registering.",
        )

    data = await audio.read()
    if not data:
        raise ApiError(400, "empty_audio", "The uploaded audio file is empty.", "Record 3–10 seconds and try again.")
    if len(data) > MAX_AUDIO_BYTES:
        raise ApiError(
            413,
            "audio_too_large",
            "The reference audio is too large.",
            f"Keep the file under {MAX_AUDIO_BYTES // (1024 * 1024)} MB.",
        )
    try:
        duration = wav_duration(data)
    except ValueError as exc:
        raise ApiError(
            400, "invalid_audio", str(exc), "Upload a WAV clip recorded in the browser."
        ) from exc
    if not MIN_REF_SECONDS <= duration <= MAX_REF_SECONDS:
        raise ApiError(
            400,
            "invalid_duration",
            f"Reference audio is {duration:.1f}s; it must be 3–10s.",
            "Record a clean, single-speaker clip between 3 and 10 seconds.",
        )

    if engine.mock:
        engine.register_voice(voice, None, ref_text, lang)
        return {
            "voice": voice,
            "lang": lang,
            "duration": round(duration, 2),
            "registered": True,
            "mock": True,
        }

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as handle:
        handle.write(data)
        path = Path(handle.name)
    try:
        engine.register_voice(voice, path, ref_text, lang)
    finally:
        path.unlink(missing_ok=True)
    return {
        "voice": voice,
        "lang": lang,
        "duration": round(duration, 2),
        "registered": True,
        "mock": False,
    }


app.include_router(router, dependencies=[Depends(require_api_key)])
