"""OpenAI-compatible speech + voice endpoints and script auto-detection."""

from __future__ import annotations

import base64
import json
import tempfile
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from .audio import encode_audio, to_pcm16, wav_duration
from .config import (
    MAX_AUDIO_BYTES,
    MAX_REF_SECONDS,
    MIN_REF_SECONDS,
    SAMPLE_RATE,
    VOICE_LANGS,
    VOICES,
)
from .protocol import ApiError, engine, prepare_text, validate_lang, validate_sampling

router = APIRouter()
MEDIA = {
    'wav': 'audio/wav',
    'pcm': 'audio/pcm',
    'mp3': 'audio/mpeg',
    'opus': 'audio/ogg; codecs=opus',
    'flac': 'audio/flac',
}
OPENAI_VOICES = {
    'alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'onyx', 'nova', 'sage',
    'shimmer', 'verse', 'marin', 'cedar', 'plain',
}
SCRIPTS = (
    (0x0900, 0x097F, 'hi'), (0x0980, 0x09FF, 'bn'), (0x0A00, 0x0A7F, 'pa'),
    (0x0A80, 0x0AFF, 'gu'), (0x0B00, 0x0B7F, 'or'), (0x0B80, 0x0BFF, 'ta'),
    (0x0C00, 0x0C7F, 'te'), (0x0C80, 0x0CFF, 'kn'), (0x0D00, 0x0D7F, 'ml'),
)


def detect_lang(text: str) -> str:
    """Guess a language from the dominant script, as the reference server does."""
    counts: dict[str, int] = {}
    for char in text:
        code = ord(char)
        if code < 0x80:
            if char.isalpha():
                counts['en'] = counts.get('en', 0) + 1
            continue
        for low, high, lang in SCRIPTS:
            if low <= code <= high:
                counts[lang] = counts.get(lang, 0) + 1
                break
    return max(counts, key=counts.get) if counts else 'en'


def resolve_voice(name: str) -> str:
    """Map OpenAI voice names to a built-in persona, then validate."""
    voice = (name or '').strip() or 'Ahana'
    if voice.lower() in OPENAI_VOICES:
        voice = 'Ahana'
    if voice.lower() not in {item.lower() for item in VOICES} and voice.lower() not in engine._registered:  # noqa: SLF001
        raise ApiError(400, 'unknown_voice', f"'{voice}' is not a registered voice.", 'Call GET /v1/voices.')
    return voice


class SpeechRequest(BaseModel):
    """OpenAI speech shape plus the model's documented extensions."""

    model: str = 'maya3'
    input: str
    language: str | None = None
    lang: str | None = None
    voice: str = 'Ahana'
    response_format: str = 'wav'
    stream_format: str = 'audio'
    normalize: bool = True
    speed: float = 1.0
    seed: int | None = None
    temperature: float | None = None
    top_k: int | None = None
    top_p: float | None = None
    repetition_penalty: float | None = None
    max_frames: int | None = None


@router.get('/v1/models')
def models() -> dict:
    return {'object': 'list', 'data': [{'id': 'maya3', 'object': 'model', 'owned_by': 'maya-research'}]}


@router.post('/v1/audio/speech')
def speech(request: SpeechRequest) -> Response:
    """Generate speech with OpenAI-compatible fields and full sampling control."""
    text = (request.input or '').strip()
    if not text:
        raise ApiError(422, 'empty_input', "'input' must not be empty.", 'Provide the text to speak.')
    lang = validate_lang(request.language or request.lang) if (request.language or request.lang) else detect_lang(text)
    voice = resolve_voice(request.voice)
    fmt = request.response_format.lower()
    usable = engine.formats()
    if fmt not in MEDIA or fmt not in usable:
        raise ApiError(
            400,
            'unsupported_format',
            f"response_format '{fmt}' is not available in this environment.",
            f"Use one of: {', '.join(usable)}.",
        )
    if request.stream_format not in ('audio', 'sse'):
        raise ApiError(400, 'invalid_request', "stream_format must be 'audio' or 'sse'.", 'Check the value.')
    if request.stream_format == 'sse' and fmt == 'flac':
        raise ApiError(400, 'invalid_request', "SSE cannot carry FLAC.", "Use response_format 'pcm'.")
    if request.speed != 1.0:
        raise ApiError(400, 'invalid_request', 'The local engine supports speed 1.0 only.', 'Use the player for speed control.')

    sampling = validate_sampling({
        'seed': request.seed, 'temperature': request.temperature, 'top_k': request.top_k,
        'top_p': request.top_p, 'repetition_penalty': request.repetition_penalty,
        'max_frames': request.max_frames,
    })
    prepared = prepare_text(text, lang, request.normalize)
    waveform = engine.generate(prepared, lang, voice, normalize=False, sampling=sampling)
    payload = encode_audio(to_pcm16(waveform), fmt, SAMPLE_RATE)
    headers = {
        'X-Sample-Rate': str(SAMPLE_RATE), 'X-Channels': '1',
        'X-Encoding': 'pcm_s16le' if fmt in ('wav', 'pcm') else fmt,
        'X-Maya3-Language': lang, 'X-Maya3-Voice': voice,
        'X-Maya3-Normalized': '1' if request.normalize else '0',
        'Cache-Control': 'no-store',
    }
    if request.stream_format == 'sse':
        delta = json.dumps({'type': 'speech.audio.delta', 'audio': base64.b64encode(payload).decode()})
        done = json.dumps({'type': 'speech.audio.done'})
        return Response(f'data: {delta}\n\ndata: {done}\n\n', media_type='text/event-stream', headers=headers)
    return Response(payload, media_type=MEDIA[fmt], headers=headers)


@router.get('/v1/voices')
def list_voices() -> dict:
    """OpenAI-style voice list with conditioning mode and training languages."""
    items = [
        {'id': name, 'mode': 'named', 'ref_lang': None,
         'meta': {'name': name, 'profile': profile, 'langs': VOICE_LANGS.get(name, '').split()}}
        for name, profile in VOICES.items()
    ]
    for name, ref_lang in sorted(engine._ref_langs.items()):  # noqa: SLF001
        items.append({'id': name, 'mode': 'icl_spk', 'ref_lang': ref_lang, 'meta': {'name': name}})
    return {'voices': items}


@router.post('/v1/voices', status_code=201)
async def add_voice(
    ref_audio: Annotated[UploadFile, File()],
    voice_id: Annotated[str, Form()],
    ref_text: Annotated[str, Form()],
    lang: Annotated[str, Form()],
    mode: Annotated[str, Form()] = 'icl_spk',
) -> dict:
    """Register a reference-clip voice (file field 'ref_audio')."""
    voice_id = voice_id.strip()
    lang = validate_lang(lang)
    if mode not in ('icl_spk', 'icl', 'spk', 'plain'):
        raise ApiError(400, 'invalid_request', f"Unknown mode '{mode}'.", 'Use icl_spk, icl, spk or plain.')
    data = await ref_audio.read()
    if not data or len(data) > MAX_AUDIO_BYTES:
        raise ApiError(400, 'invalid_audio', 'Reference audio must be a non-empty file under 12 MB.', 'Record 3–10 s.')
    duration = wav_duration(data)
    if not MIN_REF_SECONDS <= duration <= MAX_REF_SECONDS:
        raise ApiError(400, 'invalid_duration', f'Reference is {duration:.1f}s; expected 3–10 s.', 'Re-record the clip.')
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as handle:
        handle.write(data)
        path = Path(handle.name)
    try:
        engine.register_voice(voice_id, path, ref_text, lang, mode=mode)
    finally:
        path.unlink(missing_ok=True)
    return {'id': voice_id, 'mode': mode, 'ref_lang': lang, 'registered': True}


@router.delete('/v1/voices/{voice_id}')
def delete_voice(voice_id: str) -> dict:
    """Remove a session-registered voice (built-in names are protected)."""
    if not engine.remove_voice(voice_id):
        raise ApiError(404, 'voice_not_found', f"'{voice_id}' is not a registered session voice.", 'Call GET /v1/voices.')
    return {'id': voice_id, 'deleted': True}
