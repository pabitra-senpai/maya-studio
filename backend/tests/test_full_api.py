"""Checks for the full Maya 2 API surface in MOCK mode."""

from __future__ import annotations

import os

os.environ["MOCK"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from backend.server import app  # noqa: E402


def client() -> TestClient:
    return TestClient(app)


def test_health_advertises_full_capabilities() -> None:
    with client() as http:
        body = http.get("/health").json()
    assert body["capabilities"] == ["tts", "stream", "websocket", "clone", "normalize", "sampling", "openai"]
    assert "wav" in body["formats"]


def test_openai_speech_wav_and_auto_language() -> None:
    with client() as http:
        response = http.post(
            "/v1/audio/speech",
            json={"model": "maya3", "input": "नमस्ते", "response_format": "wav"},
        )
    assert response.status_code == 200
    assert response.content[:4] == b"RIFF"
    assert response.headers["x-maya3-language"] == "hi"


def test_openai_speech_pcm_and_sse() -> None:
    with client() as http:
        pcm = http.post("/v1/audio/speech", json={"input": "Hello", "response_format": "pcm"})
        sse = http.post(
            "/v1/audio/speech",
            json={"input": "Hello", "response_format": "pcm", "stream_format": "sse", "seed": 7},
        )
    assert pcm.headers["content-type"].startswith("audio/pcm")
    assert len(pcm.content) % 2 == 0
    assert sse.text.startswith("data: ")


def test_sampling_and_format_validation() -> None:
    with client() as http:
        bad_seed = http.post("/v1/audio/speech", json={"input": "Hi", "seed": -1})
        bad_speed = http.post("/v1/audio/speech", json={"input": "Hi", "speed": 1.5})
        bad_format = http.post("/v1/audio/speech", json={"input": "Hi", "response_format": "aac"})
        bad_temp = http.post("/tts", json={"text": "Hi", "lang": "en", "temperature": 9})
    assert bad_seed.status_code == 400
    assert bad_speed.status_code == 400
    assert bad_format.status_code == 400
    assert bad_temp.json()["error"]["code"] == "invalid_sampling"


def test_models_and_v1_voices() -> None:
    with client() as http:
        models = http.get("/v1/models").json()
        voices = http.get("/v1/voices").json()
    assert models["data"][0]["id"] == "maya3"
    assert len(voices["voices"]) >= 20
    assert voices["voices"][0]["mode"] == "named"
    assert "bn" in voices["voices"][0]["meta"]["langs"]


def test_normalize_and_voice_lifecycle() -> None:
    with client() as http:
        preview = http.post("/normalize", json={"text": "Pay ₹1,250 by 5 pm", "lang": "en"}).json()
        added = http.post(
            "/v1/voices",
            data={"voice_id": "demo_voice", "ref_text": "exact words", "lang": "hi", "mode": "icl_spk"},
            files={"ref_audio": ("ref.wav", _wav(5.0), "audio/wav")},
        )
        listed = http.get("/v1/voices").json()
        deleted = http.delete("/v1/voices/demo_voice")
    assert preview["normalized"] == "Pay ₹1,250 by 5 pm"  # mock passthrough
    assert added.status_code == 201
    assert any(item["id"] == "demo_voice" for item in listed["voices"])
    assert deleted.json()["deleted"] is True


def _wav(seconds: float) -> bytes:
    from backend.audio import tone_waveform, waveform_to_wav

    return waveform_to_wav(tone_waveform("exact words", seconds, 24000), 24000)


def test_websocket_speak_cancel_and_ping() -> None:
    with client() as http:
        with http.websocket_connect("/v1/tts/stream") as socket:
            metadata = socket.receive_json()
            assert metadata["type"] == "metadata"
            assert metadata["sample_rate"] == 24000
            socket.send_json({"type": "ping"})
            assert socket.receive_json()["type"] == "pong"
            socket.send_json({
                "type": "speak", "context_id": "c1", "text": "Hello there",
                "language": "en", "voice": "Ahana", "seed": 3,
            })
            kinds = []
            for _ in range(40):
                message = socket.receive_json()
                kinds.append(message["type"])
                if message["type"] == "end":
                    break
            assert "audio" in kinds
            assert kinds[-1] == "end"
