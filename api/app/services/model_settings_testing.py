import json
from typing import Any

import httpx
from fastapi import HTTPException

from app.services.volcengine import (
    VolcengineCredentialsError,
    parse_access_key_pair,
    signed_json_headers,
)

TEXT_TEST_MESSAGES = [
    {"role": "user", "content": "Reply with exactly: ready"},
]
JIMENG_TEST_ACTION = "CVSync2AsyncGetResult"
JIMENG_TEST_VERSION = "2022-08-31"
QWEN_TEST_PATH = "/tasks?limit=1"


def run_model_settings_test(target: str, settings: Any) -> dict[str, Any]:
    """按当前生效配置测试对应模型，不修改配置，也不写入素材。"""
    if target == "text":
        return _test_text_model(settings)
    if target == "image":
        return _test_image_model(settings)
    if target == "video":
        return _test_video_model(settings)
    raise HTTPException(status_code=400, detail=f"不支持的测试目标：{target}")


def _test_text_model(settings: Any) -> dict[str, Any]:
    base_url = getattr(settings, "llm_base_url", "")
    api_key = getattr(settings, "llm_api_key", "")
    model = getattr(settings, "llm_model", "")
    if not base_url or not api_key or not model:
        raise HTTPException(status_code=400, detail="文本模型配置不完整。")

    url = _chat_completion_url(base_url)
    try:
        response = httpx.post(
            url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": TEXT_TEST_MESSAGES,
                "max_tokens": 80,
                "temperature": 0,
                "stream": False,
            },
            timeout=30,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    if response.status_code in {401, 403}:
        raise HTTPException(status_code=502, detail="文本模型 API Key 无效。")
    if response.status_code >= 400:
        raise HTTPException(
            status_code=502,
            detail=f"文本模型服务返回 HTTP {response.status_code}。",
        )
    try:
        data = response.json()
    except ValueError as exc:
        raise HTTPException(status_code=502, detail="文本模型服务响应不是 JSON。") from exc
    if not isinstance(data, dict) or not data.get("choices"):
        raise HTTPException(status_code=502, detail="文本模型服务响应缺少 choices。")
    return {
        "target": "text",
        "ok": True,
        "message": f"文本模型 {model} 服务可用（连通性正常）。",
    }


def _chat_completion_url(base_url: str) -> str:
    normalized = base_url.strip().rstrip("/")
    if normalized.endswith("/chat/completions"):
        return normalized
    return f"{normalized}/chat/completions"


def _test_image_model(settings: Any) -> dict[str, Any]:
    provider = getattr(settings, "image_provider", "")
    model = getattr(settings, "image_model", "")
    if provider == "jimeng":
        _probe_jimeng(settings, getattr(settings, "image_api_key", None), "图片")
    elif provider == "qwen":
        _probe_qwen(getattr(settings, "qwen_image_base_url", None), getattr(settings, "qwen_image_api_key", None), "图片")
    else:
        raise HTTPException(status_code=400, detail=f"不支持的图片模型 Provider：{provider or '未配置'}")

    return {
        "target": "image",
        "ok": True,
        "message": f"{provider} 图片模型 {model} 服务可用（鉴权通过，未提交生成任务）。",
    }


def _test_video_model(settings: Any) -> dict[str, Any]:
    provider = getattr(settings, "video_provider", "")
    model = getattr(settings, "video_model", "")
    if provider == "jimeng":
        _probe_jimeng(settings, getattr(settings, "video_api_key", None), "视频")
    elif provider == "qwen":
        _probe_qwen(getattr(settings, "qwen_video_base_url", None), getattr(settings, "qwen_video_api_key", None), "视频")
    else:
        raise HTTPException(status_code=400, detail=f"不支持的视频模型 Provider：{provider or '未配置'}")

    return {
        "target": "video",
        "ok": True,
        "message": f"{provider} 视频模型 {model} 服务可用（鉴权通过，未提交生成任务）。",
    }


def _probe_qwen(base_url: str | None, api_key: str | None, label: str) -> None:
    """读取一次任务列表，只验证 Base URL 与 Key，不产生生成任务。"""
    if not base_url or not api_key:
        raise HTTPException(status_code=400, detail=f"Qwen{label}模型配置不完整。")
    try:
        with httpx.Client(timeout=15) as client:
            response = client.get(
                f"{base_url.rstrip('/')}{QWEN_TEST_PATH}",
                headers={"Authorization": f"Bearer {api_key}"},
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Qwen{label}模型服务不可用：{type(exc).__name__}") from exc
    if response.status_code in {401, 403}:
        raise HTTPException(status_code=502, detail=f"Qwen{label}模型 API Key 无效。")
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Qwen{label}模型服务返回 HTTP {response.status_code}。")


def _probe_jimeng(settings: Any, api_key: str | None, label: str) -> None:
    """用只读结果接口的空任务 ID 验证签名与接口可用性，不产生生成任务。"""
    if label == "图片":
        base_url = getattr(settings, "image_base_url", None)
        req_key = getattr(settings, "image_model", None)
    else:
        base_url = getattr(settings, "video_base_url", None)
        req_key = getattr(settings, "video_model", None)
    if not base_url or not api_key:
        raise HTTPException(status_code=400, detail=f"Jimeng{label}模型配置不完整。")
    try:
        access_key, secret_key = parse_access_key_pair(api_key)
    except VolcengineCredentialsError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    query = {"Action": JIMENG_TEST_ACTION, "Version": JIMENG_TEST_VERSION}
    body = json.dumps({"req_key": req_key, "task_id": ""}).encode("utf-8")
    headers = signed_json_headers(
        access_key=access_key,
        secret_key=secret_key,
        method="POST",
        url=base_url,
        query=query,
        body=body,
    )
    try:
        with httpx.Client(timeout=15) as client:
            response = client.post(base_url, params=query, content=body, headers=headers)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Jimeng{label}模型服务不可用：{type(exc).__name__}") from exc
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Jimeng{label}模型服务返回 HTTP {response.status_code}。")
    try:
        data = response.json()
    except ValueError:
        raise HTTPException(status_code=502, detail=f"Jimeng{label}模型服务响应不是 JSON。")
    if isinstance(data, dict) and data.get("code") not in (None, 10000):
        raise HTTPException(status_code=502, detail=str(data)[:240])
