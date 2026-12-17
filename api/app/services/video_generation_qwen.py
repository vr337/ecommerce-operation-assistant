import time
import uuid
from types import SimpleNamespace
from typing import Any

import httpx

from app.core.config import API_DIR, Settings
from app.models import CreativePlan, CreativePlanType
from app.services.model_settings import get_runtime_model_settings

GENERATED_VIDEOS_DIR = API_DIR / "uploads" / "generated_videos"

DEFAULT_BASE_URL = "https://dashscope.aliyuncs.com/api/v1"
DEFAULT_MODEL = "wan2.6-t2v"
DEFAULT_SIZE = "1280*720"
DEFAULT_DURATION = 5
SUBMIT_PATH = "/services/aigc/video-generation/video-synthesis"
TASK_PATH = "/tasks"
SUPPORTED_SIZES = {
    "832*480",
    "480*832",
    "624*624",
    "1280*720",
    "720*1280",
    "960*960",
    "1088*832",
    "832*1088",
    "1920*1080",
    "1080*1920",
    "1440*1440",
    "1632*1248",
    "1248*1632",
}


class QwenVideoGenerationNotConfiguredError(RuntimeError):
    """千问视频生成本地配置缺失或不被支持时抛出。"""


class QwenVideoGenerationError(RuntimeError):
    """千问视频生成过程失败时抛出，例如任务失败、超时或下载失败。"""


def is_qwen_video_generation_configured(
    settings: Settings | SimpleNamespace | None = None,
) -> bool:
    """判断本地是否已具备调用千问视频生成服务的完整配置。"""
    settings = settings or get_runtime_model_settings()
    return bool(settings.qwen_video_api_key and settings.qwen_video_model)


def generate_video_asset(
    creative_plan: CreativePlan,
    *,
    settings: Settings | SimpleNamespace | None = None,
) -> dict[str, Any]:
    """用千问模型把一条视频脚本创意方案生成为视频，返回可直接入库的素材字典。"""
    settings = settings or get_runtime_model_settings()
    if not is_qwen_video_generation_configured(settings):
        raise QwenVideoGenerationNotConfiguredError("Qwen video generation is not configured.")
    if creative_plan.type != CreativePlanType.VIDEO_SCRIPT:
        raise QwenVideoGenerationError("Only video script plans can generate video assets.")

    model = settings.qwen_video_model
    if model != DEFAULT_MODEL:
        raise QwenVideoGenerationNotConfiguredError(
            f"本模块仅支持 {DEFAULT_MODEL}，当前模型为 {model}。"
        )

    prompt = _sanitize_video_prompt(_video_prompt(creative_plan))
    workflow = _video_workflow(creative_plan)
    if workflow.get("reference_images"):
        raise QwenVideoGenerationError(
            f"{DEFAULT_MODEL} 是文生视频模型，请清空 reference_images；"
            "图生视频需要接入专用模型与接口。"
        )

    task_id = _create_qwen_video_task(prompt, settings)
    result = _poll_qwen_video_task(task_id, settings)
    video_url = _extract_qwen_video_url(result)
    public_path = _download_generated_video(video_url, creative_plan.id)
    return {
        "provider": "qwen",
        "model": model,
        "size": _video_size(settings),
        "duration": _video_duration(settings),
        "prompt": prompt,
        "workflow": workflow,
        "task_id": task_id,
        "source_url": video_url,
        "url": public_path,
        "created_at": int(time.time()),
    }


def _create_qwen_video_task(prompt: str, settings: Settings | SimpleNamespace) -> str:
    """向千问提交一次异步视频生成任务，返回服务商任务 ID。"""
    parameters: dict[str, Any] = {
        "size": _video_size(settings),
        "duration": _video_duration(settings),
        "prompt_extend": getattr(settings, "qwen_video_prompt_extend", None),
    }
    negative_prompt = _configured_string(settings, "qwen_video_negative_prompt")
    if negative_prompt:
        parameters["negative_prompt"] = negative_prompt
    shot_type = _configured_string(settings, "qwen_video_shot_type")
    if shot_type:
        parameters["shot_type"] = shot_type
    parameters["watermark"] = getattr(settings, "qwen_video_watermark", None)
    seed = _video_seed(settings)
    if seed is not None:
        parameters["seed"] = seed

    payload: dict[str, Any] = {
        "model": settings.qwen_video_model,
        "input": {"prompt": prompt},
        "parameters": parameters,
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
        raise QwenVideoGenerationError("Qwen video response did not contain task_id.")
    return task_id


def _poll_qwen_video_task(
    task_id: str,
    settings: Settings | SimpleNamespace,
) -> dict[str, Any]:
    """按配置间隔轮询任务结果，成功返回响应字典，失败或超时抛错。"""
    max_attempts = max(settings.qwen_video_poll_max_attempts, 1)
    interval = max(settings.qwen_video_poll_interval_seconds, 1)

    for _attempt in range(max_attempts):
        data = _post_qwen_json(
            settings=settings,
            method="GET",
            path=f"{TASK_PATH}/{_quote_task_id(task_id)}",
            timeout=30,
        )
        status = _qwen_task_status(data)
        if status == "SUCCEEDED" and _extract_qwen_video_url(data):
            return data
        if status in {"FAILED", "CANCELED", "UNKNOWN"}:
            detail = _qwen_task_error(data)
            suffix = f": {detail}" if detail else ""
            raise QwenVideoGenerationError(
                f"Qwen video task ended with status: {status}{suffix}"
            )
        time.sleep(interval)

    raise QwenVideoGenerationError("Qwen video task timed out.")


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
    base_url = (settings.qwen_video_base_url or "").rstrip("/")
    if not base_url:
        raise QwenVideoGenerationNotConfiguredError("Qwen video base URL is not configured.")
    headers = {
        "Authorization": f"Bearer {settings.qwen_video_api_key}",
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
            data: Any = response.json()
    except httpx.HTTPStatusError as exc:
        raise QwenVideoGenerationError(_provider_error_detail(exc.response)) from exc
    except httpx.HTTPError as exc:
        raise QwenVideoGenerationError(_http_error_detail("Qwen video request failed", exc)) from exc
    except ValueError as exc:
        raise QwenVideoGenerationError("Qwen video response was not valid JSON.") from exc

    error = _qwen_response_error(data)
    if error:
        raise QwenVideoGenerationError(error)
    return data


def _video_size(settings: Settings | SimpleNamespace) -> str:
    """取得并规范化 DashScope 协议使用的星号尺寸。"""
    size_value = _configured_string(settings, "qwen_video_size")
    if not size_value:
        raise QwenVideoGenerationNotConfiguredError("Qwen video size is not configured.")
    size = size_value.replace("x", "*")
    if size not in SUPPORTED_SIZES:
        raise QwenVideoGenerationError(f"Unsupported Qwen video size: {size}")
    return size


def _video_duration(settings: Settings | SimpleNamespace) -> int:
    """读取视频时长并按 wan2.6-t2v 的允许范围校验。"""
    duration = getattr(settings, "qwen_video_duration", None)
    if duration in (None, ""):
        raise QwenVideoGenerationNotConfiguredError("Qwen video duration is not configured.")
    try:
        duration = int(duration)
    except (TypeError, ValueError) as exc:
        raise QwenVideoGenerationError("Qwen video duration must be an integer.") from exc
    if not 2 <= duration <= 15:
        raise QwenVideoGenerationError("Qwen video duration must be between 2 and 15 seconds.")
    return duration


def _video_seed(settings: Settings | SimpleNamespace) -> int | None:
    """读取随机种子；空配置表示由服务商随机生成。"""
    seed = getattr(settings, "qwen_video_seed", None)
    if seed in (None, ""):
        return None
    try:
        seed = int(seed)
    except (TypeError, ValueError) as exc:
        raise QwenVideoGenerationError("Qwen video seed must be an integer.") from exc
    if not 0 <= seed <= 2147483647:
        raise QwenVideoGenerationError("Qwen video seed must be between 0 and 2147483647.")
    return seed


def _configured_string(settings: Settings | SimpleNamespace, name: str) -> str:
    """读取可空字符串配置，非字符串值按未配置处理。"""
    value = getattr(settings, name, None)
    return value.strip() if isinstance(value, str) else ""


def _quote_task_id(task_id: str) -> str:
    """转义任务 ID，避免其作为 URL 路径参数时改变请求路径。"""
    return httpx.URL(path=task_id).path


def _extract_qwen_task_id(data: dict[str, Any]) -> str:
    """从提交响应中提取任务 ID。"""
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


def _extract_qwen_video_url(data: dict[str, Any]) -> str:
    """从任务结果中提取生成视频地址。"""
    for container in (data.get("output"), data):
        if not isinstance(container, dict):
            continue
        video_url = container.get("video_url")
        if isinstance(video_url, str) and video_url.startswith(("http://", "https://")):
            return video_url
    return ""


def _video_prompt(creative_plan: CreativePlan) -> str:
    """优先使用方案里的 video_prompt，缺失时按脚本字段拼出可用提示词。"""
    content = creative_plan.content or {}
    prompt = content.get("video_prompt")
    if isinstance(prompt, str) and prompt.strip():
        return prompt.strip()

    scene_lines: list[str] = []
    scenes = content.get("scenes", [])
    if isinstance(scenes, list):
        for scene in scenes:
            if not isinstance(scene, dict):
                continue
            visual = scene.get("visual", "")
            if isinstance(visual, str) and visual.strip():
                scene_lines.append(visual.strip())

    parts = [
        f"电商短视频，脚本标题：{creative_plan.title}",
        f"核心角度：{content.get('angle', '')}",
        f"开头钩子：{content.get('hook', '')}",
        "镜头画面：" + "；".join(scene_lines),
        f"转化引导：{content.get('cta', '')}",
        "商业广告质感，画面干净，产品主体清晰，适合电商信息流投放。",
    ]
    workflow_lines = _workflow_prompt_lines(content)
    if workflow_lines:
        parts.insert(-1, workflow_lines)
    return "\n".join(part for part in parts if part.strip())


def _video_workflow(creative_plan: CreativePlan) -> dict[str, Any]:
    """整理本次视频生成的工作流元数据，供提示词拼接与运营复核使用。"""
    content = creative_plan.content or {}
    reference_images = _string_list(content.get("reference_images"))
    return {
        "mode": "image_to_video" if reference_images else "text_to_video",
        "reference_images": reference_images,
        "subtitle_lines": _string_list(content.get("subtitle_lines")),
        "voiceover_text": _string_value(content.get("voiceover_text")),
        "edit_notes": _string_value(content.get("edit_notes")),
    }


def _workflow_prompt_lines(content: dict) -> str:
    """把工作流元数据整理成可拼进提示词的若干行文本。"""
    lines: list[str] = []
    if _string_list(content.get("reference_images")):
        lines.append("Reference image: keep the product shape, package texture, and hero color consistent.")
    subtitle_lines = _string_list(content.get("subtitle_lines"))
    if subtitle_lines:
        lines.append("Subtitle beats: " + " / ".join(subtitle_lines[:6]))
    voiceover_text = _string_value(content.get("voiceover_text"))
    if voiceover_text:
        lines.append("Voiceover: " + voiceover_text)
    edit_notes = _string_value(content.get("edit_notes"))
    if edit_notes:
        lines.append("Editing notes: " + edit_notes)
    return "\n".join(lines)


def _string_list(value: object) -> list[str]:
    """把任意输入归一化为非空字符串列表，支持列表与换行文本两种形式。"""
    if isinstance(value, list):
        return [item.strip() for item in value if isinstance(item, str) and item.strip()]
    if isinstance(value, str):
        return [item.strip() for item in value.splitlines() if item.strip()]
    return []


def _string_value(value: object) -> str:
    """把任意输入归一化为字符串，非字符串一律视为空。"""
    return value.strip() if isinstance(value, str) else ""


def _sanitize_video_prompt(prompt: str) -> str:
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


def _download_generated_video(video_url: str, creative_plan_id: int) -> str:
    """把供应商临时地址的视频下载到本地，返回项目对外可访问的本地路径。"""
    GENERATED_VIDEOS_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"video-plan-{creative_plan_id}-{uuid.uuid4().hex}.mp4"
    output_path = GENERATED_VIDEOS_DIR / filename

    try:
        with httpx.Client(timeout=180, follow_redirects=True) as client:
            response = client.get(video_url)
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise QwenVideoGenerationError(
            _http_error_detail("Generated video download failed", exc)
        ) from exc

    output_path.write_bytes(response.content)
    return f"/uploads/generated_videos/{filename}"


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
