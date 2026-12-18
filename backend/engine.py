"""Single, locked wrapper around the Maya 2 Native engine.

The real model is loaded exactly once at startup. All generation calls share a
re-entrant lock because the engine's seats are not assumed to be thread-safe.
MOCK mode returns a labelled synthetic tone and needs no ML dependencies.
"""

from __future__ import annotations

import logging
import os
import threading
from typing import Iterator

from .audio import available_formats, to_pcm16, tone_waveform
from .config import MODEL_ID, SAMPLE_RATE, VOICES

logger = logging.getLogger("maya_studio.engine")


class ModelNotLoadedError(RuntimeError):
    """Raised when generation is attempted before the model is ready."""


class Engine:
    """Own the model instance, device info and the session voice registry."""

    def __init__(self, mock: bool = False, max_seats: int = 1) -> None:
        self.mock = mock
        self.max_seats = max_seats
        self.device = "mock" if mock else "cpu"
        self._model: object | None = None
        self._lock = threading.RLock()
        self._registered: set[str] = set()
        self._ref_langs: dict[str, str] = {}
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
            self._model = Maya3TTS.from_pretrained(MODEL_ID, max_seats=self.max_seats)
            logger.info("Loaded %s on %s with %d seat(s)", MODEL_ID, self.device, self.max_seats)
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
        self,
        text: str,
        lang: str,
        voice: str,
        normalize: bool = True,
        sampling: dict[str, object] | None = None,
    ) -> object:
        """Return a float32-compatible mono waveform at 24 kHz."""
        if self.mock:
            return self._mock_waveform(text)
        model = self._require_model()
        with self._lock:
            return model.generate(  # type: ignore[attr-defined]
                text, lang=lang, voice=voice, normalize=normalize, **(sampling or {})
            )

    def stream_pcm(
        self,
        text: str,
        lang: str,
        voice: str,
        normalize: bool = True,
        sampling: dict[str, object] | None = None,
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
                text, lang=lang, voice=voice, normalize=normalize, **(sampling or {})
            ):
                if hasattr(chunk, "astype"):
                    yield chunk.astype("<i2", copy=False).tobytes()
                elif hasattr(chunk, "tobytes"):
                    yield chunk.tobytes()
                else:
                    yield to_pcm16(chunk)

    def register_voice(
        self, name: str, ref_path: object, ref_text: str, lang: str, mode: str = "icl_spk"
    ) -> None:
        """Register a permitted reference voice for this session.

        Modes: icl_spk (default), icl, spk, plain.
        """
        if not self.mock:
            model = self._require_model()
            with self._lock:
                model.register_voice(  # type: ignore[attr-defined]
                    name, ref_audio=str(ref_path), ref_text=ref_text, lang=lang, mode=mode
                )
        self._registered.add(name.lower())
        self._ref_langs[name.lower()] = lang
        logger.info("Registered voice %r (reference language %s, mode %s)", name, lang, mode)

    def remove_voice(self, name: str) -> bool:
        """Remove a session-registered voice. Built-in names are never removed."""
        if not self.mock:
            model = self._require_model()
            with self._lock:
                remove = getattr(model, "remove_voice", None)
                if remove is not None:
                    remove(name)
        lowered = name.lower()
        removed = lowered in self._registered
        self._registered.discard(lowered)
        self._ref_langs.pop(name.lower(), None)
        return removed

    def normalize_text(self, text: str, lang: str) -> str:
        """Preview the bundled engine normalizer (numbers, dates, currency, URLs)."""
        if self.mock:
            return text  # no engine available; UI labels the mock response
        try:
            from maya3.text import normalise_text  # type: ignore[import-not-found]

            return str(normalise_text(text, lang))
        except Exception as exc:  # noqa: BLE001 - report a clean error
            raise ModelNotLoadedError(f"Normalizer unavailable: {type(exc).__name__}: {exc}") from exc

    def formats(self) -> list[str]:
        """Audio formats this environment can actually encode."""
        return available_formats()
