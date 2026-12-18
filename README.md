# Maya Studio

**Free, open-source speech generation for everyone.** Maya Studio is a beautiful web
console for [Maya 2 Native](https://huggingface.co/maya-research/maya2-native), the
open-weight multilingual TTS model by Maya Research (Apache-2.0). It speaks **12
languages** (11 Indian languages + English) with **20 built-in voices**, streaming
generation and zero-shot voice cloning.

![Maya Studio — a voice instrument for 12 languages](web/public/og-image.svg)

**🔴 Live demo:** https://pabitra-senpai.github.io/maya-studio/

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/pabitra-senpai/maya-studio/blob/main/notebooks/maya_colab.ipynb)
[![Open In Kaggle](https://kaggle.com/static/images/open-in-kaggle.svg)](https://www.kaggle.com/kernels/welcome?src=https://github.com/pabitra-senpai/maya-studio/blob/main/notebooks/maya_kaggle.ipynb)
[![Deploy web to GitHub Pages](https://github.com/pabitra-senpai/maya-studio/actions/workflows/deploy.yml/badge.svg)](https://github.com/pabitra-senpai/maya-studio/actions/workflows/deploy.yml)
[![CI](https://github.com/pabitra-senpai/maya-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/pabitra-senpai/maya-studio/actions/workflows/ci.yml)

> GitHub Pages only serves static files — it **cannot run the model**. The website
> talks to a free GPU notebook you start yourself. Nothing is uploaded to a paid
> service and no account is required.

## How it works

```mermaid
flowchart LR
  A[Website on GitHub Pages] -- HTTPS / paste URL --> B[cloudflared quick tunnel]
  B --> C[FastAPI in free Colab / Kaggle]
  C -- maya3.Maya3TTS --> D[Maya 2 Native on a T4 GPU]
  D -- 24 kHz WAV / PCM --> C --> B --> A
```

1. You run the notebook: it installs the model, starts the FastAPI wrapper and
   opens a public HTTPS tunnel.
2. You paste the printed URL into the website's connection panel.
3. The site checks `/health`, loads the voice roster, then generates speech and
   plays it in a custom waveform player. It can also clone a permitted voice and
   keep a local history of recent takes.

## Quick start (3 steps)

1. Click **Open in Colab** or **Open in Kaggle** above. Set the accelerator to a
   **T4 GPU** (Kaggle: also turn **Internet = On**).
2. Run all cells top to bottom. The install cell downloads ~3–5 GB of CUDA
   wheels and the server cell downloads ~5 GB of model files — 5–15 minutes of
   apparent silence is normal on a first run (the install cell now shows a
   progress bar). Copy the big printed URL from the tunnel cell.
3. Open the [live site](https://pabitra-senpai.github.io/maya-studio/), paste the
   URL, press **Connect**, write something and press **Generate speech**.

**Every new notebook run gets a new URL** — paste the fresh one each time. Keep
the notebook tab open while you use the site.

## Supported languages

`as` Assamese · **`bn` Bengali** · `en` English · `gu` Gujarati · `hi` Hindi ·
`kn` Kannada · `ml` Malayalam · `mr` Marathi · `or` Odia · `pa` Punjabi ·
`ta` Tamil · `te` Telugu

The interface is fully English. The **speech-language** selector still offers
all 12 languages (English names with their codes), and sample phrases follow the
selected language.

**Voices (20):** Ahana, Vaidehi, Malini, Charvi, Jahnavi, Anirban, Nakul, Vasant,
Siddhant, Satvik, Abhay, Nivedita, Ishwari, Ritvik, Vrinda, Sreekar, Kayal,
Shaunak, Akshat, Tanushree. Names are synthetic personas, not real people.
Pick a voice with training coverage in your language for the most native sound;
see the [model card](https://huggingface.co/maya-research/maya2-native#voices).

## Full Maya 2 Native access

The website and its backend expose the model's documented capabilities, not just
basic TTS:

- **12 languages, 20 voices** with training-language coverage shown in the voice
  picker; cross-lingual combinations are flagged before you generate.
- **Streaming** two ways: HTTP PCM chunks used for low-latency playback in the
  browser, and a WebSocket (`/v1/tts/stream`) with context IDs, cancellation and
  ping/pong for voice-agent adapters.
- **Voice cloning** from a 3–10 s WAV clip with exact transcript and consent,
  including cross-lingual cloning (reference language ≠ output language).
- **Text normalization preview** for numbers, dates, currency, URLs and emails,
  via the engine's bundled normalizer (`/normalize`).
- **Sampling controls**: `seed`, `temperature`, `top_k`, `top_p` and
  `repetition_penalty` per request — the same seed, text and voice reproduce the
  same audio when the request runs alone.
- **Expressive inline tags** (`[laughs]`, `[sighs]`, `[whispers]`, …) as sample
  chips — best effort, as documented by the model card.
- **OpenAI-compatible HTTP**: `POST /v1/audio/speech` (auto language detection,
  `wav`/`pcm`/`flac`/`mp3`/`opus`, SSE), `GET/POST/DELETE /v1/voices` and
  `GET /v1/models`. See [backend/README.md](backend/README.md).
- **Optional offline mode**: cache weights + Mimi + ECAPA once, then set
  `HF_HUB_OFFLINE=1` in the notebook.
- **Installable PWA** with an offline shell, and history export/import.

`MAX_SEATS` is configurable (1 seat ≈ 9.2 GB peak, 16 seats ≈ 12.8 GB); a free
16 GB T4 can run up to about 16 seats, with one seat as the safe default.

## Free hosting options and honest limits

| Option | Cost | Notes |
|---|---|---|
| Google Colab (T4) | Free with quota | Sessions time out; new tunnel URL each run; T4 can be unavailable at busy times. |
| Kaggle (GPU T4) | Free with weekly quota | Internet must be enabled; session limits apply; new URL each run. |
| The website on GitHub Pages | Free | Static only — needs the notebook backend for any generation. |

The single-seat model peaks around **9.2 GB GPU memory** plus CUDA context, so a
16 GB T4 works with headroom. Generation depends on the free GPU's availability;
latency figures published by Maya Research use an H100 and are not a promise for
free tiers. Assamese is cross-lingual for all built-in voices, very short prompts
are less stable, and URLs/digits remain hard even with normalization.

**Optional slower route (verified):** the community
[`moonbox-dev/maya2-native-ONNX`](https://huggingface.co/moonbox-dev/maya2-native-ONNX)
build runs on CPU/CUDA/DirectML with ONNX Runtime (~5.4 GB fp16, Apache-2.0 with
Mimi CC-BY-4.0). It has no frame-by-frame streaming and requires adapting
`backend/engine.py`; use it only if no GPU is available.

## Local development

```bash
# Website (Vite + React + TypeScript + Tailwind + motion)
cd web
npm install
npm run dev          # http://localhost:5173/maya-studio/
npm run lint && npm test && npm run build

# Backend — lightweight wrapper
cd ../backend
python -m pip install -r requirements.txt
MOCK=1 python -m uvicorn backend.server:app --host 0.0.0.0 --port 8000
python -m pytest tests -q
```

`MOCK=1` returns a clearly-labelled synthetic tone so the UI can be developed and
tested end to end without a GPU. It is off by default. With a real GPU and
`maya3[server]` installed, omit it.

Configuration via environment variables: `MOCK`, `MAX_SEATS`, `API_KEY` (off by
default), `ALLOWED_ORIGINS` (default `*`), `HF_HUB_OFFLINE`. See
[backend/README.md](backend/README.md).

## Responsible use and licensing

Clone **only** voices you own or have explicit permission to clone. Disclose
synthetic speech to listeners. Maya 2 Native adds **no audio watermark**, and it
must not be used for impersonation, fraud, harassment or disinformation.

- This project's own code: **MIT** ([LICENSE](LICENSE)).
- Maya 2 Native model + inference engine: **Apache-2.0**, by Maya Research.
- Component licenses: Qwen3-1.7B-Base (Apache-2.0), Kyutai Mimi (**CC-BY-4.0**),
  SpeechBrain ECAPA-TDNN (Apache-2.0).
- **Not affiliated with or endorsed by Maya Research.** See [NOTICE.md](NOTICE.md).
- Exact identifiers and every fact were verified from the model card on
  2026-12-18: [docs/model-notes.md](docs/model-notes.md).
- Design rationale: [web/DESIGN.md](web/DESIGN.md).

## Credits

Built by the Maya Studio contributors. Model created by **Maya Research** —
Dheemanth Reddy BS, Bharath Kumar Kakumani, Sai Charan Thippareddy, Prahalad
Boreddy and Nikil Thalapaneni — with thanks to Qwen, Kyutai, SpeechBrain and the
Hugging Face community.
