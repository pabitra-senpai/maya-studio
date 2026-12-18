"""End-to-end checks against the dependency-free MOCK server."""

from __future__ import annotations

import os

os.environ["MOCK"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from backend.server import app  # noqa: E402


def client() -> TestClient:
    return TestClient(app)


def test_health_reports_mock() -> None:
    with client() as http:
        body = http.get("/health").json()
    assert body["status"] == "ok"
    assert body["mode"] == "mock"
    assert body["sample_rate"] == 24000
    assert body["model_loaded"] is True


def test_voices_and_languages() -> None:
    with client() as http:
        body = http.get("/voices").json()
    assert len(body["voices"]) == 20
    codes = [item["code"] for item in body["languages"]]
    assert codes == ["as", "bn", "en", "gu", "hi", "kn", "ml", "mr", "or", "pa", "ta", "te"]


def test_tts_returns_wav() -> None:
    with client() as http:
        response = http.post(
            "/tts", json={"text": "নমস্কার", "lang": "bn", "voice": "Ahana"}
        )
    assert response.status_code == 200
    assert response.content[:4] == b"RIFF"
    assert response.headers["x-maya-mock"] == "1"


def test_stream_returns_raw_pcm() -> None:
    with client() as http:
        response = http.post(
            "/tts/stream", json={"text": "Hello there", "lang": "en", "voice": "Ahana"}
        )
    assert response.status_code == 200
    assert len(response.content) > 1000
    assert response.headers["x-sample-rate"] == "24000"
    assert len(response.content) % 2 == 0  # int16 samples


def _reference_wav(seconds: float) -> bytes:
    from backend.audio import tone_waveform, waveform_to_wav

    return waveform_to_wav(tone_waveform("transcript", seconds, 24000), 24000)


def test_clone_registers_a_valid_reference() -> None:
    with client() as http:
        response = http.post(
            "/clone",
            data={
                "ref_text": "this is the exact transcript",
                "lang": "bn",
                "voice": "my_voice",
                "consent": "true",
            },
            files={"audio": ("ref.wav", _reference_wav(5.0), "audio/wav")},
        )
    assert response.status_code == 200
    assert response.json()["registered"] is True


def test_clone_rejects_short_reference_and_missing_consent() -> None:
    with client() as http:
        short = http.post(
            "/clone",
            data={
                "ref_text": "too short",
                "lang": "bn",
                "voice": "short_voice",
                "consent": "true",
            },
            files={"audio": ("ref.wav", _reference_wav(1.0), "audio/wav")},
        )
        no_consent = http.post(
            "/clone",
            data={"ref_text": "transcript here", "lang": "bn", "voice": "v", "consent": "false"},
            files={"audio": ("ref.wav", _reference_wav(5.0), "audio/wav")},
        )
    assert short.json()["error"]["code"] == "invalid_duration"
    assert no_consent.json()["error"]["code"] == "consent_required"


def test_validation_errors_are_clean_json() -> None:
    with client() as http:
        bad_lang = http.post("/tts", json={"text": "hi", "lang": "xx"})
        bad_voice = http.post("/tts", json={"text": "hi", "lang": "hi", "voice": "Nobody"})
    assert bad_lang.status_code == 400
    assert bad_lang.json()["error"]["code"] == "unsupported_language"
    assert bad_voice.json()["error"]["code"] == "unknown_voice"
    assert "traceback" not in bad_lang.text.lower()
