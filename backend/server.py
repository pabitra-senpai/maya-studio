"""FastAPI service exposing the full Maya 2 Native surface to Maya Studio.

Run from the repository root:
    python -m uvicorn backend.server:app --host 0.0.0.0 --port 8000

Set MOCK=1 for a clearly-labelled synthetic-tone server (no model, no GPU).
"""

from __future__ import annotations

import logging
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Iterator

from fastapi import Depends, FastAPI, File, Form, Header, Request, UploadFile, WebSocket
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
    VOICE_LANGS,
    VOICES,
)
from .engine import ModelNotLoadedError
from .openai_api import router as openai_router
from .protocol import (
    ALLOWED_ORIGINS,
    API_KEY,
    MAX_SEATS,
    MOCK,
    ApiError,
    engine,
    prepare_text,
    validate_lang,
    validate_sampling,
    validate_voice,
    VOICE_NAME_RE,
)
from .ws import stream_socket

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("maya_studio.server")

router = APIRouter()


class TTSRequest(BaseModel):
    """Text-to-speech request body, including the engine's sampling controls."""

    text: str
    lang: str
    voice: str = "Ahana"
    normalize: bool = True
    seed: int | None = None
    temperature: float | None = None
    top_k: int | None = None
    top_p: float | None = None
    repetition_penalty: float | None = None
    max_frames: int | None = None


class NormalizeRequest(BaseModel):
    """Text preview request for the bundled normalizer."""

    text: str
    lang: str


def validate_request(request: TTSRequest) -> tuple[str, str, str, dict]:
    """Return (text, lang, voice, sampling) or raise a clean client-facing error."""
    text = (request.text or "").strip()
    if not text:
        raise ApiError(422, "empty_text", "The text to speak is empty.", "Type a sentence first.")
    if len(text) > MAX_TEXT_CHARS:
        raise ApiError(422, "text_too_long", f"The text exceeds {MAX_TEXT_CHARS} characters.", "Split long text into requests.")
    lang = validate_lang(request.lang)
    sampling = validate_sampling({
        "seed": request.seed, "temperature": request.temperature, "top_k": request.top_k,
        "top_p": request.top_p, "repetition_penalty": request.repetition_penalty,
        "max_frames": request.max_frames,
    })
    return prepare_text(text, lang, request.normalize), lang, validate_voice(request.voice), sampling


def require_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
    """Optional shared-secret check. Off unless API_KEY is set."""
    if API_KEY and x_api_key != API_KEY:
        raise ApiError(401, "unauthorized", "Invalid or missing API key.",
                       "Send the configured key in the X-API-Key header.")


@asynccontextmanager
async def lifespan(_: FastAPI) -> Iterator[None]:
    engine.load()
    yield
    engine.close()


app = FastAPI(
    title="Maya Studio API",
    description="Full local API surface for Maya 2 Native (Apache-2.0, Maya Research).",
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
    """Report readiness, device, seats and the formats this environment can encode."""
    ready = engine.loaded
    payload = {
        "status": "ok" if ready else "degraded",
        "model_loaded": ready,
        "device": engine.device,
        "mode": "mock" if engine.mock else "live",
        "model": "maya-research/maya2-native",
        "sample_rate": SAMPLE_RATE,
        "version": VERSION,
        "max_seats": MAX_SEATS,
        "formats": engine.formats(),
        "capabilities": ["tts", "stream", "websocket", "clone", "normalize", "sampling", "openai"],
    }
    if engine.error:
        payload["detail"] = engine.error
    return JSONResponse(status_code=200 if ready else 503, content=payload)


@router.get("/voices")
def voices() -> dict[str, object]:
    """List built-in voices with training-language coverage, clones and 12 languages."""
    items = [
        {"name": name, "profile": profile, "langs": VOICE_LANGS.get(name, "").split()}
        for name, profile in VOICES.items()
    ]
    for name in sorted(engine._registered):  # noqa: SLF001 - session registry
        if name.title() not in VOICES:
            items.append({"name": name, "profile": "Your voice (this session)",
                          "langs": [engine._ref_langs.get(name, "")]})  # noqa: SLF001
    return {
        "voices": items,
        "languages": [{"code": code, "name": name} for code, name in LANGUAGES.items()],
        "sample_rate": SAMPLE_RATE,
        "clone_supported": True,
    }


@router.post("/normalize")
def normalize(request: NormalizeRequest) -> dict[str, str]:
    """Preview how the bundled normalizer speaks numbers, dates and currency."""
    lang = validate_lang(request.lang)
    return {"text": request.text, "lang": lang, "normalized": prepare_text(request.text, lang, True)}


@router.post("/tts")
def tts(request: TTSRequest) -> Response:
    """Synthesize speech and return a canonical WAV file."""
    text, lang, voice, sampling = validate_request(request)
    waveform = engine.generate(text, lang, voice, normalize=False, sampling=sampling)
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
    text, lang, voice, sampling = validate_request(request)
    if not engine.loaded:
        raise ApiError(503, "model_not_ready", "The model is not ready yet.", "Check /health.")

    def chunks() -> Iterator[bytes]:
        try:
            yield from engine.stream_pcm(text, lang, voice, normalize=False, sampling=sampling)
        except Exception:  # noqa: BLE001 - cannot change status mid-stream
            logger.exception("Streaming failed")

    return StreamingResponse(
        chunks(),
        media_type="audio/pcm",
        headers={
            "X-Sample-Rate": str(SAMPLE_RATE), "X-Channels": "1", "X-Sample-Width": "2",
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
        raise ApiError(400, "invalid_voice_name", "Voice names must be 1–32 letters, digits, '-' or '_'.",
                       "Try a short name like 'my_voice'.")
    if voice.lower() in {name.lower() for name in VOICES}:
        raise ApiError(400, "reserved_voice_name", "That name belongs to a built-in voice.", "Choose a different name.")
    if len(ref_text.strip()) < 2:
        raise ApiError(400, "missing_transcript", "The exact transcript is required.", "Type what is spoken in the clip.")
    if not consent:
        raise ApiError(403, "consent_required", "You must confirm you own or have permission to clone this voice.",
                       "Tick the consent box before registering.")

    data = await audio.read()
    if not data:
        raise ApiError(400, "empty_audio", "The uploaded audio file is empty.", "Record 3–10 seconds and try again.")
    if len(data) > MAX_AUDIO_BYTES:
        raise ApiError(413, "audio_too_large", "The reference audio is too large.",
                       f"Keep the file under {MAX_AUDIO_BYTES // (1024 * 1024)} MB.")
    try:
        duration = wav_duration(data)
    except ValueError as exc:
        raise ApiError(400, "invalid_audio", str(exc), "Upload a WAV clip recorded in the browser.") from exc
    if not MIN_REF_SECONDS <= duration <= MAX_REF_SECONDS:
        raise ApiError(400, "invalid_duration", f"Reference audio is {duration:.1f}s; it must be 3–10s.",
                       "Record a clean, single-speaker clip between 3 and 10 seconds.")

    if engine.mock:
        engine.register_voice(voice, None, ref_text, lang)
    else:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as handle:
            handle.write(data)
            path = Path(handle.name)
        try:
            engine.register_voice(voice, path, ref_text, lang)
        finally:
            path.unlink(missing_ok=True)
    return {"voice": voice, "lang": lang, "duration": round(duration, 2),
            "registered": True, "mock": engine.mock}


app.include_router(router, dependencies=[Depends(require_api_key)])
app.include_router(openai_router, dependencies=[Depends(require_api_key)])


@app.websocket("/v1/tts/stream")
async def websocket_stream(websocket: WebSocket) -> None:
    """Low-latency streaming with contexts, cancellation and ping/pong."""
    if API_KEY and websocket.headers.get("x-api-key") != API_KEY:
        await websocket.close(code=4401)
        return
    await stream_socket(websocket)
