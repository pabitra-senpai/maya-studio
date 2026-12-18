"""Small WAV/PCM helpers built on the standard library only.

Keeping this dependency-free lets MOCK mode run anywhere, including Termux,
without torch, numpy or soundfile. The real engine's numpy arrays are handled
duck-typed, so this module never needs to import numpy either.
"""

from __future__ import annotations

import io
import math
import struct
import wave
from typing import Iterable, Sequence


def to_pcm16(waveform: Iterable[float]) -> bytes:
    """Convert float samples in [-1, 1] to little-endian signed 16-bit PCM."""
    samples = [int(max(-1.0, min(1.0, float(x))) * 32767) for x in waveform]
    return struct.pack(f"<{len(samples)}h", *samples)


def pcm16_to_wav(pcm: bytes, sample_rate: int) -> bytes:
    """Wrap raw s16le mono PCM in a canonical WAV container."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(sample_rate)
        out.writeframes(pcm)
    return buffer.getvalue()


def waveform_to_wav(waveform: Sequence[float], sample_rate: int) -> bytes:
    """Convert float samples straight to a WAV byte string."""
    return pcm16_to_wav(to_pcm16(waveform), sample_rate)


def wav_duration(data: bytes) -> float:
    """Return the duration of a WAV byte string in seconds."""
    try:
        with wave.open(io.BytesIO(data), "rb") as handle:
            rate = handle.getframerate()
            if rate <= 0:
                raise ValueError("invalid sample rate")
            return handle.getnframes() / rate
    except (wave.Error, EOFError, ValueError) as exc:
        raise ValueError("The file is not a readable mono/stereo WAV.") from exc


def available_formats() -> list[str]:
    """Formats this environment can encode, from the optional soundfile codecs."""
    formats = ['wav', 'pcm']
    try:
        import soundfile as sf  # type: ignore[import-not-found]

        names = sf.available_formats()
        if 'FLAC' in names:
            formats.append('flac')
        if 'MP3' in names and 'MPEG_LAYER_III' in sf.available_subtypes('MP3'):
            formats.append('mp3')
        if 'OGG' in names and 'OPUS' in sf.available_subtypes('OGG'):
            formats.append('opus')
    except Exception:  # noqa: BLE001 - soundfile is optional outside the notebook
        pass
    return formats


def encode_audio(pcm: bytes, fmt: str, sample_rate: int) -> bytes:
    """Encode raw s16le mono PCM into the requested OpenAI speech format."""
    if fmt == 'wav':
        return pcm16_to_wav(pcm, sample_rate)
    if fmt == 'pcm':
        return pcm
    import numpy as np  # type: ignore[import-not-found]
    import soundfile as sf  # type: ignore[import-not-found]

    major, subtype = {
        'flac': ('FLAC', 'PCM_16'),
        'mp3': ('MP3', 'MPEG_LAYER_III'),
        'opus': ('OGG', 'OPUS'),
    }[fmt]
    samples = np.frombuffer(pcm, dtype='<i2').astype('<f4') / 32768.0
    buffer = io.BytesIO()
    sf.write(buffer, samples, sample_rate, format=major, subtype=subtype)
    return buffer.getvalue()


def tone_waveform(text: str, seconds: float, sample_rate: int) -> list[float]:
    """Generate a clearly synthetic two-tone waveform for MOCK mode.

    Duration and pitch vary with the input so different requests are visibly
    different in the UI. This is *not* speech and is never enabled by default.
    """
    seed = sum(ord(char) for char in text) % 97
    base = 180.0 + seed * 2.0
    total = int(seconds * sample_rate)
    result: list[float] = []
    for index in range(total):
        time = index / sample_rate
        envelope = min(1.0, time / 0.05, (total - index) / sample_rate / 0.08)
        wave = math.sin(2 * math.pi * base * time)
        wave += 0.35 * math.sin(2 * math.pi * base * 1.5 * time)
        result.append(max(-1.0, min(1.0, wave * envelope * 0.5)))
    return result
