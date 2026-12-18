"""Single, locked wrapper around the Maya 2 Native engine.

The real model is loaded exactly once at startup. All generation calls share a
re-entrant lock because the engine's seats are not assumed to be thread-safe.
MOCK mode returns a labelled synthetic tone and needs no ML dependencies.
"""

from __future__ import annotations

import logging
import threading
from typing import Iterator

from .audio import to_pcm16, tone_waveform
from .config import MODEL_ID, SAMPLE_RATE, VOICES

logger = logging.getLogger("maya_studio.engine")


class ModelNotLoadedError(RuntimeError):
    """Raised when generation is attempted before the model is ready."""


class Engine:
    """Own the model instance, device info and the session voice registry."""

    def __init__(self, mock: bool = False) -> None:
        self.mock = mock
        self.device = "mock" if mock else "cpu"
        self._model: object | None = None
        self._lock = threading.RLock()
        self._registered: set[str] = set()
        self.error: str | None = None

    @property
    def loaded(self) -> bool:
        return self.mock or self._model is not None

    def load(self) -> None:
        """Load weights once. Failures are recorded, never raised at startup."""
        if self.mock:
            logger.warning("MOCK mode enabled — audio is a synthetic tone, not speech.")
            return
        try:
            import torch  # type: ignore[import-not-found]

            from maya3 import Maya3TTS  # type: ignore[import-not-found]

            self.device = (
                torch.cuda.get_device_name(0)
                if torch.cuda.is_available()
                else "cpu"
            )
            self._model = Maya3TTS.from_pretrained(MODEL_ID, max_seats=1)
            logger.info("Loaded %s on %s", MODEL_ID, self.device)
        except Exception as exc:  # noqa: BLE001 - degrade gracefully, report cleanly
            self.error = f"{type(exc).__name__}: {exc}"
            logger.exception("Could not load %s; /health will report degraded", MODEL_ID)

    def close(self) -> None:
        """Release the model if one was loaded."""
        with self._lock:
            close = getattr(self._model, "close", None)
            if close is not None:
                close()
            self._model = None

    def is_known_voice(self, name: str) -> bool:
        """Accept built-in voices (case-insensitive) and session clones."""
        lowered = name.lower()
        return lowered in {voice.lower() for voice in VOICES} or lowered in self._registered

    def _require_model(self) -> object:
        if self._model is None:
            detail = self.error or "The model is still loading or failed to load."
            raise ModelNotLoadedError(detail)
        return self._model

    def _mock_waveform(self, text: str) -> list[float]:
        seconds = min(8.0, max(1.5, len(text) / 14))
        return tone_waveform(text, seconds, SAMPLE_RATE)

    def generate(
        self, text: str, lang: str, voice: str, normalize: bool = True
    ) -> object:
        """Return a float32-compatible mono waveform at 24 kHz."""
        if self.mock:
            return self._mock_waveform(text)
        model = self._require_model()
        with self._lock:
            return model.generate(  # type: ignore[attr-defined]
                text, lang=lang, voice=voice, normalize=normalize
            )

    def stream_pcm(
        self, text: str, lang: str, voice: str, normalize: bool = True
    ) -> Iterator[bytes]:
        """Yield little-endian int16 PCM chunks (24 kHz, mono)."""
        if self.mock:
            samples = self._mock_waveform(text)
            step = SAMPLE_RATE // 4  # 250 ms chunks
            for start in range(0, len(samples), step):
                yield to_pcm16(samples[start : start + step])
            return

        model = self._require_model()
        with self._lock:
            for chunk in model.stream(  # type: ignore[attr-defined]
                text, lang=lang, voice=voice, normalize=normalize
            ):
                if hasattr(chunk, "astype"):
                    yield chunk.astype("<i2", copy=False).tobytes()
                elif hasattr(chunk, "tobytes"):
                    yield chunk.tobytes()
                else:
                    yield to_pcm16(chunk)

    def register_voice(
        self, name: str, ref_path: object, ref_text: str, lang: str
    ) -> None:
        """Register a permitted reference voice for this session."""
        if not self.mock:
            model = self._require_model()
            with self._lock:
                model.register_voice(  # type: ignore[attr-defined]
                    name, ref_audio=str(ref_path), ref_text=ref_text, lang=lang
                )
        self._registered.add(name.lower())
        logger.info("Registered voice %r (reference language %s)", name, lang)
