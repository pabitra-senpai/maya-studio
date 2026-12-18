# Maya Studio backend

A small FastAPI wrapper around the open-weight **Maya 2 Native** model by Maya
Research (Apache-2.0). The real model runs in Colab/Kaggle; this server is what
the GitHub Pages site talks to through an HTTPS tunnel.

> The model itself is **never** installed here by default. The notebooks install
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
| `MOCK` | `0` | `1` returns a synthetic tone (no model, no GPU). Report as `mode: mock` in `/health`. |
| `API_KEY` | unset | If set, every request must send `X-API-Key: <value>`. |
| `ALLOWED_ORIGINS` | `*` | Comma-separated CORS origins, e.g. `https://pabitra-senpai.github.io`. |

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | `status`, `model_loaded`, `device`, `mode`, `sample_rate`. |
| `GET` | `/voices` | 20 built-in voices, session clones, 12 language codes. |
| `POST` | `/tts` | JSON `{text, lang, voice, normalize}` → WAV file. |
| `POST` | `/tts/stream` | Same body → raw s16le PCM chunks (24 kHz, mono). |
| `POST` | `/clone` | Multipart `audio`, `ref_text`, `lang`, `voice`, `consent` → registers a session voice. |

Limits: text ≤ 1000 chars; languages limited to the verified 12 codes; clone
reference audio ≤ 12 MB and 3–10 seconds. All errors are JSON with
`error.code`, `error.message` and `error.hint` — never a raw stack trace.

## Concurrency and lifecycle

The model is loaded once at startup (`max_seats=1`, ~9.2 GB peak, fits a 16 GB
T4). All generation calls share a lock so concurrent web requests are safe.
The reference clip for cloning is written to a temporary file, registered, and
deleted immediately.

See `docs/model-notes.md` for model facts verified from the official card.
