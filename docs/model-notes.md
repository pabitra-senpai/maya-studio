# Maya 2 Native — verified model notes

All facts below were read directly from the official model card and its
agent guide on **2026-12-18** (not guessed). Sources:

- Model card: https://huggingface.co/maya-research/maya2-native
- Raw card: https://huggingface.co/maya-research/maya2-native/resolve/main/README.md
- Agent guide: https://huggingface.co/maya-research/maya2-native/resolve/main/AGENT_GUIDE.md
- Voices: https://huggingface.co/maya-research/maya2-native/resolve/main/voices/voices.json
- Engine source: https://github.com/MayaResearch/maya2-native

> **If the task brief ever conflicts with this file, the model card wins.**
> Differences are called out at the bottom.

## 1. Identity and naming (important gotcha)

| Field | Exact value |
|---|---|
| Public model name | **Maya 2 Native** (aliases: Maya2 Native, Maya-2-Native) |
| HF model id | `maya-research/maya2-native` |
| Python package | `maya3` |
| Import / class | `from maya3 import Maya3TTS` |
| Config filename | `maya3_config.json` |
| Loader | `Maya3TTS.from_pretrained("maya-research/maya2-native", max_seats=1)` |

The implementation keeps the earlier internal `maya3` name. It is **not** a
separate "Maya 3" release. Changing the import to `maya2` breaks it.

## 2. Install and runtime

```bash
python -m venv .venv
source .venv/bin/activate
pip install "maya3[server] @ git+https://github.com/MayaResearch/maya2-native" \
  --extra-index-url https://download.pytorch.org/whl/cu128
```

- **Linux**, **Python 3.10–3.12**, NVIDIA driver with **CUDA 12.8**.
- A generic `transformers` TTS pipeline is *not* a supported loader.
- First use downloads: weights, Kyutai Mimi codec, SpeechBrain ECAPA encoder.
  Cache all three, then `HF_HUB_OFFLINE=1` for offline use.

## 3. Audio and APIs

- Sample rate **24,000 Hz, mono**. Model frames are **80 ms**.
- `generate(...)` → `float32` mono NumPy waveform.
- `stream(...)` → signed **int16 PCM chunks** (`s16le`, 24 kHz mono). `astream()` is async.
- Normalization: Python requires `normalize=True`; HTTP/WS servers enable it by default.
- Local HTTP: `POST /v1/audio/speech` (`language`, `voice`, `response_format`, `normalize`), `GET /health` (200 when ready, 503 while loading), `GET /v1/voices`, `POST /v1/voices`.
- Local WebSocket: `/v1/tts/stream`. No built-in auth on the reference server.
- Voice cloning: `tts.register_voice(name, ref_audio=..., ref_text=..., lang=...)`. Clean single-speaker clip, **3–10 s recommended**, exact transcript, reference language may differ from output. Mode `icl_spk` (audio + ECAPA embedding). Similarity is approximate.

## 4. Voices (20 built-in, case-insensitive)

Ahana, Vaidehi, Malini, Charvi, Jahnavi, Anirban, Nakul, Vasant, Siddhant,
Satvik, Abhay, Nivedita, Ishwari, Ritvik, Vrinda, Sreekar, Kayal, Shaunak,
Akshat, Tanushree.

## 5. Languages (12)

`as` Assamese · `bn` Bengali · `en` English · `gu` Gujarati · `hi` Hindi ·
`kn` Kannada · `ml` Malayalam · `mr` Marathi · `or` Odia · `pa` Punjabi ·
`ta` Tamil · `te` Telugu.

That is **11 Indian languages + English**. Assamese is cross-lingual for every
built-in voice (no voice has ≥1 h of Assamese training audio).

## 6. Hardware / memory

| Seats | Steady GPU mem | Peak while loading |
|---|---|---|
| 1 | 7.7 GB | **9.2 GB** |
| 8 | 9.7 GB | 10.9 GB |
| 16 | 11.7 GB | 12.8 GB |
| 32 | 15.8 GB | 16.5 GB |

Add ~0.5 GB for CUDA context. **A free Colab/Kaggle T4 (16 GB) is enough for
`max_seats=1`** with ~6 GB of headroom; the card recommends 12 GB+ generally.

## 7. License and component licenses

- Model weights and inference code: **Apache-2.0**.
- Component licenses preserved on redistribution:
  - Qwen3-1.7B-Base — Apache-2.0
  - Kyutai Mimi — **CC-BY-4.0**
  - SpeechBrain ECAPA-TDNN — Apache-2.0
- **No audio watermark** is added by this release — apps must handle consent/disclosure.
- This project is **not affiliated with or endorsed by Maya Research** (see NOTICE.md).

## Differences from the task brief

- Brief said "reportedly ~9.2 GB at load, so a 16 GB T4 should work" — confirmed.
- Brief said "reportedly 24 kHz" — confirmed exactly.
- Brief said package `maya3` / class `Maya3TTS` / `maya3_config.json` — confirmed.
- Brief said streaming "only if cleanly supported" — confirmed: `stream()` yields int16 PCM, so `/tts/stream` is enabled.
- Brief said 12 languages (11 Indian + English) — confirmed; voice count is 20 (not otherwise stated in brief).
- No contradictions found; only extra detail added (20 voices, Python 3.10–3.12, Mimi CC-BY-4.0, no watermark).
