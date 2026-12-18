"""WebSocket streaming with concurrent contexts, cancellation and ping/pong."""

from __future__ import annotations

import asyncio
import base64
import json
import struct
import uuid
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect

from .config import LANGUAGES, SAMPLE_RATE
from .protocol import ApiError, engine, prepare_text, validate_lang, validate_sampling, validate_voice

MAX_CONTEXTS = 8
FRAME_SAMPLES = SAMPLE_RATE // 12  # 80 ms frame


async def stream_socket(websocket: WebSocket) -> None:
    """Serve the documented local streaming protocol on one WebSocket."""
    await websocket.accept()
    await websocket.send_json({
        'type': 'metadata', 'sample_rate': SAMPLE_RATE, 'encoding': 'pcm_s16le',
        'channels': 1, 'max_contexts': MAX_CONTEXTS, 'languages': list(LANGUAGES),
    })
    send_lock = asyncio.Lock()
    contexts: dict[str, dict[str, Any]] = {}

    async def send(message: dict | bytes, *, binary: bool = False) -> None:
        async with send_lock:
            if binary:
                await websocket.send_bytes(message)  # type: ignore[arg-type]
            else:
                await websocket.send_json(message)

    async def pump(cid: str, context: dict[str, Any]) -> None:
        generator = None
        try:
            generator = engine.stream_pcm(
                context['text'], context['lang'], context['voice'],
                normalize=False, sampling=context['sampling'],
            )
            received = 0
            for chunk in generator:
                if context['cancelled']:
                    break
                received += len(chunk) // 2
                if context['binary']:
                    encoded = cid.encode()
                    await send(struct.pack('<I', len(encoded)) + encoded + chunk, binary=True)
                else:
                    await send({
                        'type': 'audio', 'context_id': cid,
                        'audio': base64.b64encode(chunk).decode(),
                    })
                await asyncio.sleep(0)  # let cancel/ping messages through between frames
            if context['cancelled']:
                await send({'type': 'end', 'context_id': cid, 'reason': 'cancelled',
                            'frames': received // FRAME_SAMPLES, 'audio_s': round(received / SAMPLE_RATE, 3)})
            else:
                await send({'type': 'end', 'context_id': cid, 'reason': 'aeos',
                            'frames': received // FRAME_SAMPLES, 'audio_s': round(received / SAMPLE_RATE, 3)})
        except ApiError as exc:
            await send({'type': 'error', 'context_id': cid, 'code': exc.code, 'error': exc.message})
        except Exception as exc:  # noqa: BLE001 - never leak a raw traceback to the client
            await send({'type': 'error', 'context_id': cid, 'code': 'internal',
                        'error': f'{type(exc).__name__}: {exc}'})
        finally:
            if generator is not None:
                generator.close()
            contexts.pop(cid, None)

    try:
        while True:
            raw = await websocket.receive()
            if raw.get('type') == 'websocket.disconnect':
                break
            text = raw.get('text')
            if text is None:
                await send({'type': 'error', 'code': 'invalid_request', 'error': 'Send JSON text messages.'})
                continue
            try:
                message = json.loads(text)
            except ValueError:
                await send({'type': 'error', 'code': 'invalid_request', 'error': 'Message is not valid JSON.'})
                continue
            if not isinstance(message, dict):
                await send({'type': 'error', 'code': 'invalid_request', 'error': 'Message must be a JSON object.'})
                continue
            cid = message.get('context_id')
            kind = message.get('type')
            try:
                if kind == 'ping':
                    await send({'type': 'pong', **({'context_id': cid} if isinstance(cid, str) else {})})
                elif kind == 'cancel':
                    context = contexts.get(cid) if isinstance(cid, str) else None
                    if context is not None:
                        context['cancelled'] = True
                elif kind == 'speak':
                    if not isinstance(cid, str) or not cid:
                        raise ApiError(400, 'invalid_request', "'context_id' is required.", 'Use a short unique id.')
                    if cid in contexts:
                        raise ApiError(400, 'invalid_request', f"Context '{cid}' is still active.", 'Use a new id.')
                    if len(contexts) >= MAX_CONTEXTS:
                        raise ApiError(429, 'too_many_contexts', f'At most {MAX_CONTEXTS} contexts per socket.', 'Wait for one to finish.')
                    text_value = message.get('text')
                    if not isinstance(text_value, str) or not text_value.strip():
                        raise ApiError(422, 'invalid_request', "'text' must be a non-empty string.", 'Provide the text.')
                    language = message.get('language') or message.get('lang')
                    lang = validate_lang(language) if language else 'bn'
                    voice = validate_voice(message.get('voice', 'Ahana'))
                    normalize = message.get('normalize', True)
                    if not isinstance(normalize, bool):
                        raise ApiError(400, 'invalid_request', "'normalize' must be a boolean.", 'Check the value.')
                    sampling = validate_sampling({
                        key: message.get(key) for key in
                        ('seed', 'temperature', 'top_k', 'top_p', 'repetition_penalty', 'max_frames')
                    })
                    binary = message.get('binary', False)
                    if not isinstance(binary, bool):
                        raise ApiError(400, 'invalid_request', "'binary' must be a boolean.", 'Check the value.')
                    prepared = prepare_text(text_value.strip(), lang, normalize)
                    context = {'text': prepared, 'lang': lang, 'voice': voice,
                               'sampling': sampling, 'binary': binary, 'cancelled': False}
                    contexts[cid] = context
                    asyncio.create_task(pump(cid, context))
                else:
                    raise ApiError(400, 'invalid_request', "Unknown message type; use speak, cancel or ping.", 'Check the type.')
            except ApiError as exc:
                await send({'type': 'error', 'context_id': cid if isinstance(cid, str) else None,
                            'code': exc.code, 'error': exc.message})
    except WebSocketDisconnect:
        pass
    finally:
        for context in contexts.values():
            context['cancelled'] = True
        await asyncio.sleep(0)
