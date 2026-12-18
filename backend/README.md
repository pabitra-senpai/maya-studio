# Maya Studio backend

A small FastAPI wrapper exposing the **full local API surface** of the open-weight
**Maya 2 Native** model by Maya Research (Apache-2.0). The real model runs in
Colab/Kaggle; the GitHub Pages site talks to this server through an HTTPS tunnel.

> The model itself is **not** installed here by default. The notebooks install
> `maya3[server]` (torch + CUDA) in the notebook environment.

## Run locally

From the repository root:

```bash
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.server:app --host 0.0.0.0 --port 8000
```

For a dependency-free, clearly-labelled test server:

```bash
MOCK=1 python -m uvicorn backend.server:app --host 0.0.0.0 --port 8000
```

Interactive docs: http://localhost:8000/docs

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `MOCK` | `0` | `1` returns a synthetic tone (no model, no GPU). Reported in `/health`. |
| `MAX_SEATS` | `1` | Concurrent engine seats. 1 seat peaks ~9.2 GB; 8 → 10.9 GB; 16 → 12.8 GB. A 16 GB T4 supports up to ~16. |
| `API_KEY` | unset | If set, every HTTP request needs `X-API-Key` (WS uses the same header). |
| `ALLOWED_ORIGINS` | `*` | Comma-separated CORS origins. |
| `HF_HUB_OFFLINE` | unset | Set to `1` after caching weights, Mimi and ECAPA in the notebook. |

## Endpoints

### Studio API

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Status, device, seats, formats and capability list. |
| `GET` | `/voices` | 20 built-in voices **with training-language coverage**, clones, 12 languages. |
| `POST` | `/tts` | `{text, lang, voice, normalize, seed, temperature, top_k, top_p, repetition_penalty, max_frames}` → WAV. |
| `POST` | `/tts/stream` | Same body → raw s16le PCM chunks (24 kHz, mono). |
| `POST` | `/normalize` | `{text, lang}` → normalized text preview (numbers, dates, currency, URLs). |
| `POST` | `/clone` | Multipart `audio`, `ref_text`, `lang`, `voice`, `consent` → session voice. |

### OpenAI-compatible API

| Method | Path | Description |
|---|---|---|
| `GET` | `/v1/models` | OpenAI-style model list (`maya3`). |
| `POST` | `/v1/audio/speech` | `{input, language, voice, response_format, normalize, seed, …}`; `language` is auto-detected from script when omitted. Formats: `wav`, `pcm`, `flac`, `mp3`, `opus` (encoder permitting), plus `stream_format: "sse"`. Speed is 1.0. |
| `GET` | `/v1/voices` | Voice list with `mode`, `ref_lang` and `meta.langs`. |
| `POST` | `/v1/voices` | Multipart `ref_audio`, `voice_id`, `ref_text`, `lang`, `mode`. |
| `DELETE` | `/v1/voices/{id}` | Remove a session voice. |

### WebSocket

`WS /v1/tts/stream` implements the reference protocol: a `metadata` welcome,
`speak` with a `context_id`, repeated `audio` messages (base64 PCM or `binary: true`
frames), one `end` per context, `cancel`, and `ping`/`pong`. Up to 8 contexts per
socket. The web app uses HTTP streaming for simple seek/download playback; the
WebSocket is available for voice-agent adapters and cancellation.

Limits: text ≤ 4000 chars; 12 verified language codes; cloning reference ≤ 12 MB
and 3–10 s. Errors are JSON with `error.code`, `error.message` and `error.hint` —
never a raw stack trace. The model is loaded once at startup and all calls share
a lock; the engine itself batches concurrent seats.

See `docs/model-notes.md` for all model facts verified from the official card.
