# NOTICE

## Maya Studio

Maya Studio is an independent, free, open-source web interface that makes the
open-weight **Maya 2 Native** text-to-speech model easier to use. It is
licensed under the MIT License (see `LICENSE`).

**This project is not affiliated with, sponsored by, or endorsed by Maya
Research.** The name "Maya Studio" is used descriptively and does not imply a
relationship with Maya Research.

## Maya 2 Native (third-party model)

- Model: [maya-research/maya2-native](https://huggingface.co/maya-research/maya2-native)
- Inference engine: [MayaResearch/maya2-native](https://github.com/MayaResearch/maya2-native)
- Created by Maya Research. Model weights and inference code are licensed
  under the **Apache License, Version 2.0**:
  https://www.apache.org/licenses/LICENSE-2.0

Maya Studio does not redistribute the model weights. Users download and run
the model themselves in their own Colab/Kaggle session under its own license.

### Upstream component licenses

The Maya 2 Native release builds on components that retain their own licenses.
When redistributing or using these components, preserve their notices and
attribution:

- **Qwen3-1.7B-Base** — Apache-2.0 — https://huggingface.co/Qwen/Qwen3-1.7B-Base
- **Kyutai Mimi** (neural audio codec) — **CC-BY-4.0** — https://huggingface.co/kyutai/mimi
- **SpeechBrain ECAPA-TDNN** (speaker encoder) — Apache-2.0 — https://huggingface.co/speechbrain/spkrec-ecapa-voxceleb

## Responsible use

Maya 2 Native adds **no audio watermark**. Only clone voices you own or have
explicit permission to clone, disclose synthetic speech to listeners, and do
not use this project for impersonation, fraud, harassment, or disinformation.

See `docs/model-notes.md` for the exact identifiers and facts verified from
the model card on 2026-12-18.
