import time
import uuid
from types import SimpleNamespace
from typing import Any

import httpx

from app.core.config import API_DIR, Settings
from app.models import CreativePlan, CreativePlanType
from app.services.model_settings import get_runtime_model_settings

UPLOADS_DIR = API_DIR / "uploads"
GENERATED_IMAGES_DIR = UPLOADS_DIR / "generated_images"

DEFAULT_BASE_URL = "https://dashscope.aliyuncs.com/api/v1"
DEFAULT_MODEL = "qwen-image-2.1-pro"
DEFAULT_SIZE = "1024*1024"
SUBMIT_PATH = "/services/aigc/image-generation/generation"
TASK_PATH = "/tasks"


class QwenImageGenerationNotConfiguredError(RuntimeError):
    """千问图片生成本地配置缺失或不被支持时抛出。"""


class QwenImageGenerationError(RuntimeError):
    """千问图片生成过程失败时抛出，例如任务失败、轮询超时或下载失败。"""


def is_qwen_image_generation_configured(
    settings: Settings | SimpleNamespace | None = None,
) -> bool:
    """判断本地是否已具备调用千问图片生成服务的完整配置。"""
    settings = settings or get_runtime_model_settings()
    return bool(settings.qwen_image_api_key and settings.qwen_image_model)


def generate_main_image_asset(
    creative_plan: CreativePlan,
    *,
    settings: Settings | SimpleNamespace | None = None,
) -> dict[str, Any]:
    """用千问模型把一条主图创意方案生成为图片，返回可直接入库的素材字典。"""
    settings = settings or get_runtime_model_settings()
    if not is_qwen_image_generation_configured(settings):
        raise QwenImageGenerationNotConfiguredError("Qwen image generation is not configured.")
    if creative_plan.type != CreativePlanType.MAIN_IMAGE:
        raise QwenImageGenerationError("Only main image plans can generate image assets.")

    model = settings.qwen_image_model
    if model != DEFAULT_MODEL:
        raise QwenImageGenerationNotConfiguredError(
            f"本模块仅支持 {DEFAULT_MODEL}，当前模型为 {model}。"
        )

    prompt = _sanitize_image_prompt(_main_image_prompt(creative_plan))
    task_id = _create_qwen_image_task(prompt, settings)
    result = _poll_qwen_image_task(task_id, settings)
    image_url = _extract_qwen_image_url(result)
    public_path = _download_generated_image(image_url, creative_plan.id)
    return {
        "provider": "qwen",
        "model": model,
        "size": _image_size(settings),
        "prompt": prompt,
        "task_id": task_id,
        "source_url": image_url,
        "url": public_path,
        "created_at": int(time.time()),
    }


def _create_qwen_image_task(prompt: str, settings: Settings | SimpleNamespace) -> str:
    """向千问提交一次异步图片生成任务，返回服务商任务 ID。"""
    payload: dict[str, Any] = {
        "model": settings.qwen_image_model,
        "input": {
            "messages": [
                {
                    "role": "user",
                    "content": [{"text": prompt}],
                }
            ]
        },
        "parameters": {
            "prompt_extend": getattr(settings, "qwen_image_prompt_extend", None),
            "n": getattr(settings, "qwen_image_n", None),
            "size": _image_size(settings),
        },
    }
    data = _post_qwen_json(
        settings=settings,
        method="POST",
        path=SUBMIT_PATH,
        payload=payload,
        timeout=120,
        async_task=True,
    )
    task_id = _extract_qwen_task_id(data)
    if not task_id:
        raise QwenImageGenerationError("Qwen image response did not contain task_id.")
    return task_id


def _poll_qwen_image_task(
    task_id: str,
    settings: Settings | SimpleNamespace,
) -> dict[str, Any]:
    """按配置间隔轮询任务结果，成功返回响应字典，失败或超时抛错。"""
    max_attempts = max(settings.qwen_image_poll_max_attempts, 1)
    interval = max(settings.qwen_image_poll_interval_seconds, 1)

    for _attempt in range(max_attempts):
        data = _post_qwen_json(
            settings=settings,
            method="GET",
            path=f"{TASK_PATH}/{_quote_task_id(task_id)}",
            timeout=30,
        )
        status = _qwen_task_status(data)
        if status == "SUCCEEDED" and _extract_qwen_image_url(data):
            return data
        if status in {"FAILED", "CANCELED", "UNKNOWN"}:
            detail = _qwen_task_error(data)
            suffix = f": {detail}" if detail else ""
            raise QwenImageGenerationError(
                f"Qwen image task ended with status: {status}{suffix}"
            )
        time.sleep(interval)

    raise QwenImageGenerationError("Qwen image task timed out.")


def _post_qwen_json(
    *,
    settings: Settings | SimpleNamespace,
    method: str,
    path: str,
    payload: dict[str, Any] | None = None,
    timeout: int,
    async_task: bool = False,
) -> dict[str, Any]:
    """按统一流程发送一次千问请求：鉴权、发送并校验业务错误。"""
    base_url = (settings.qwen_image_base_url or "").rstrip("/")
    if not base_url:
        raise QwenImageGenerationNotConfiguredError("Qwen image base URL is not configured.")
    headers = {
        "Authorization": f"Bearer {settings.qwen_image_api_key}",
        "Content-Type": "application/json",
    }
    if async_task:
        headers["X-DashScope-Async"] = "enable"

    try:
        with httpx.Client(timeout=timeout) as client:
            response = client.request(
                method,
                f"{base_url}{path}",
                json=payload,
                headers=headers,
            )
            response.raise_for_status()
            data = response.json()
    except httpx.HTTPStatusError as exc:
        raise QwenImageGenerationError(_provider_error_detail(exc.response)) from exc
    except httpx.HTTPError as exc:
        raise QwenImageGenerationError(_http_error_detail("Qwen image request failed", exc)) from exc
    except ValueError as exc:
        raise QwenImageGenerationError("Qwen image response was not valid JSON.") from exc

    error = _qwen_response_error(data)
    if error:
        raise QwenImageGenerationError(error)
    return data


def _image_size(settings: Settings | SimpleNamespace) -> str:
    """把项目统一的星号尺寸规范化为千问 DashScope 协议要求的尺寸。"""
    size = getattr(settings, "qwen_image_size", None)
    if not size:
        raise QwenImageGenerationNotConfiguredError("Qwen image size is not configured.")
    return size.replace("x", "*")


def _quote_task_id(task_id: str) -> str:
    """转义任务 ID，避免其作为 URL 路径参数时改变请求路径。"""
    return httpx.URL(path=task_id).path


def _extract_qwen_task_id(data: dict[str, Any]) -> str:
    """从 submission 响应中提取任务 ID。"""
    output = data.get("output")
    if isinstance(output, dict) and isinstance(output.get("task_id"), str):
        return output["task_id"]
    return ""


def _qwen_task_status(data: dict[str, Any]) -> str:
    """读取任务状态；响应缺失状态时返回空字符串。"""
    output = data.get("output")
    if isinstance(output, dict) and isinstance(output.get("task_status"), str):
        return output["task_status"].upper()
    return ""


def _qwen_response_error(data: dict[str, Any]) -> str:
    """提取同步错误响应中的服务商错误，成功时返回空字符串。"""
    parts = [
        str(data.get(key)).strip()
        for key in ("code", "message")
        if isinstance(data.get(key), str) and data.get(key).strip()
    ]
    return " - ".join(parts)[:500]


def _qwen_task_error(data: dict[str, Any]) -> str:
    """提取异步任务失败原因，成功或信息缺失时返回空字符串。"""
    output = data.get("output")
    if not isinstance(output, dict):
        return _qwen_response_error(data)
    parts = [
        str(output[key]).strip()
        for key in ("code", "message")
        if isinstance(output.get(key), str) and output.get(key).strip()
    ]
    return " - ".join(parts)[:500]


def _extract_qwen_image_url(data: dict[str, Any]) -> str:
    """从任务结果中提取第一张生成图片的临时地址。"""
    output = data.get("output")
    if not isinstance(output, dict):
        return ""
    choices = output.get("choices")
    if not isinstance(choices, list):
        return ""
    for choice in choices:
        if not isinstance(choice, dict):
            continue
        message = choice.get("message")
        if not isinstance(message, dict):
            continue
        content = message.get("content")
        if not isinstance(content, list):
            continue
        for item in content:
            if not isinstance(item, dict):
                continue
            image = item.get("image")
            if isinstance(image, str) and image.startswith(("http://", "https://")):
                return image
    return ""


def _main_image_prompt(creative_plan: CreativePlan) -> str:
    """优先使用方案里的 image_prompt，缺失时按方案字段拼出可用提示词。"""
    content = creative_plan.content or {}
    image_prompt = content.get("image_prompt")
    if isinstance(image_prompt, str) and image_prompt.strip():
        return image_prompt.strip()

    prompt_parts = [
        f"电商商品主图，方案标题：{creative_plan.title}",
        f"主文案：{content.get('headline', '')}",
        f"副文案：{content.get('sub_headline', '')}",
        f"画面布局：{content.get('layout', '')}",
        f"视觉重点：{content.get('visual_focus', '')}",
        "干净背景，商品主体清晰，商业摄影质感，适合电商首图。",
    ]
    return "\n".join(part for part in prompt_parts if part.strip())


def _sanitize_image_prompt(prompt: str) -> str:
    """清理服务商协议可能不接受的特殊字符，保留提示词的业务语义。"""
    replacements = {
        "\u00a5": "yuan",
        "\uffe5": "yuan",
        "\u201c": '"',
        "\u201d": '"',
        "\u2018": "'",
        "\u2019": "'",
        "\u2028": "\n",
        "\u2029": "\n",
    }
    for old, new in replacements.items():
        prompt = prompt.replace(old, new)
    return "".join(
        char for char in prompt if char in {"\n", "\t"} or ord(char) >= 32
    ).strip()


def _download_generated_image(image_url: str, creative_plan_id: int) -> str:
    """把供应商临时地址的图片下载到本地，返回项目对外可访问的本地路径。"""
    GENERATED_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"main-image-plan-{creative_plan_id}-{uuid.uuid4().hex}.png"
    output_path = GENERATED_IMAGES_DIR / filename

    try:
        with httpx.Client(timeout=120, follow_redirects=True) as client:
            response = client.get(image_url)
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise QwenImageGenerationError(
            _http_error_detail("Generated image download failed", exc)
        ) from exc

    output_path.write_bytes(response.content)
    return f"/uploads/generated_images/{filename}"


def _provider_error_detail(response: httpx.Response) -> str:
    """把服务商的错误响应整理成一段可写入日志与异常的简短文本。"""
    try:
        data: Any = response.json()
    except ValueError:
        return response.text[:500]
    return str(data)[:500]


def _http_error_detail(message: str, exc: httpx.HTTPError) -> str:
    """统一格式化 HTTP 异常信息，便于区分网络错误与业务错误。"""
    return f"{message}: {type(exc).__name__}: {exc}"
