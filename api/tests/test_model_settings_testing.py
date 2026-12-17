from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.services.model_settings_testing import run_model_settings_test


def test_test_model_settings_dispatches_text(monkeypatch):
    settings = SimpleNamespace(
        llm_base_url="https://llm.example/v1",
        llm_api_key="{{SECRET_l5gvbngc}}",
        llm_model="text-model",
    )
    captured = {}

    class FakeResponse:
        status_code = 200

        def json(self):
            return {"choices": [{"message": {"content": "ready"}}]}

    def fake_post(url, **kwargs):
        captured.update(url=url, kwargs=kwargs)
        return FakeResponse()

    monkeypatch.setattr(
        "app.services.model_settings_testing.httpx.post",
        fake_post,
    )

    result = run_model_settings_test("text", settings)

    assert result["target"] == "text"
    assert "text-model" in result["message"]
    assert captured["url"].endswith("/chat/completions")
    assert captured["kwargs"]["json"]["model"] == "text-model"


@pytest.mark.parametrize(
    ("target", "probe_name", "expected_model"),
    [
        ("image", "_probe_jimeng", "image-model"),
        ("video", "_probe_jimeng", "video-model"),
    ],
)
def test_test_model_settings_probes_media_without_generation(
    monkeypatch,
    target,
    probe_name,
    expected_model,
):
    settings = SimpleNamespace(
        image_provider="jimeng",
        image_model="image-model",
        video_provider="jimeng",
        video_model="video-model",
    )
    captured = {}

    def fake_probe(*args):
        captured["args"] = args

    monkeypatch.setattr(
        f"app.services.model_settings_testing.{probe_name}",
        fake_probe,
    )

    result = run_model_settings_test(target, settings)

    assert result["target"] == target
    assert expected_model in result["message"]
    assert captured["args"][0] is settings
    assert "未提交生成任务" in result["message"]


def test_qwen_probe_does_not_create_generation_task(monkeypatch):
    settings = SimpleNamespace(
        image_provider="qwen",
        image_model="qwen-image-model",
        qwen_image_base_url="https://qwen.example/v1",
        qwen_image_api_key="test-key",
    )
    captured = {}

    class FakeResponse:
        status_code = 200

    class FakeClient:
        def __init__(self, **_kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def get(self, url, **kwargs):
            captured.update(url=url, headers=kwargs.get("headers"))
            return FakeResponse()

    monkeypatch.setattr(
        "app.services.model_settings_testing.httpx.Client",
        FakeClient,
    )

    result = run_model_settings_test("image", settings)

    assert result["ok"] is True
    assert captured["url"] == "https://qwen.example/v1/tasks?limit=1"
    assert captured["headers"]["Authorization"] == "Bearer test-key"


def test_test_model_settings_rejects_unsupported_provider():
    settings = SimpleNamespace(image_provider="unknown", image_model="unknown-model")

    with pytest.raises(HTTPException) as exc_info:
        run_model_settings_test("image", settings)

    assert exc_info.value.status_code == 400
