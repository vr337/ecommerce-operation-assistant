from types import SimpleNamespace
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import SessionLocal
from app.models import ModelProviderSetting, ModelTarget

# 定义文本与模型类型枚举的字典映射
TARGETS = {
    "text": ModelTarget.TEXT,
    "image": ModelTarget.IMAGE,
    "video": ModelTarget.VIDEO,
}

MEDIA_PROVIDERS = {
    "image": ["jimeng", "qwen"],
    "video": ["jimeng", "qwen"],
}

EXTENSION_FIELDS = {
    "image": [
        "qwen_image_n",
        "qwen_image_prompt_extend",
    ],
    "video": [
        "qwen_video_prompt_extend",
        "qwen_video_negative_prompt",
        "qwen_video_shot_type",
        "qwen_video_watermark",
        "qwen_video_seed",
    ],
}

FIELD_LABELS = {
    "provider": "Provider",
    "base_url": "Base URL",
    "model": "Model",
    "size": "输出尺寸",
    "duration": "时长（秒）",
    "poll_interval_seconds": "轮询间隔（秒）",
    "poll_max_attempts": "最大轮询次数",
    "api_key": "API Key",
}

PROVIDER_LABELS = {
    "jimeng": "即梦",
    "qwen": "千问",
}

MEDIA_FIELDS = {
    "image": {
        "jimeng": [
            "provider", "base_url", "model", "size",
            "poll_interval_seconds", "poll_max_attempts", "api_key",
        ],
        "qwen": [
            "provider", "base_url", "model", "size",
            "poll_interval_seconds", "poll_max_attempts", "api_key",
        ],
    },
    "video": {
        "jimeng": [
            "provider", "base_url", "model", "size", "duration",
            "poll_interval_seconds", "poll_max_attempts", "api_key",
        ],
        "qwen": [
            "provider", "base_url", "model", "size", "duration",
            "poll_interval_seconds", "poll_max_attempts", "api_key",
        ],
    },
}

REQUIRED_FIELDS = {
    "text": ["base_url", "model", "api_key"],
    "image": ["base_url", "model", "size", "poll_interval_seconds", "poll_max_attempts", "api_key"],
    "video": [
        "base_url", "model", "size", "duration",
        "poll_interval_seconds", "poll_max_attempts", "api_key",
    ],
}

ENV_FIELD_MAP = {
    "text": {
        "base_url": "llm_base_url",
        "model": "llm_model",
        "api_key": "llm_api_key",
    },
    "image": {
        "jimeng": {
            "base_url": "image_base_url",
            "model": "image_model",
            "size": "image_size",
            "poll_interval_seconds": "image_poll_interval_seconds",
            "poll_max_attempts": "image_poll_max_attempts",
            "api_key": "image_api_key",
        },
        "qwen": {
            "base_url": "qwen_image_base_url",
            "model": "qwen_image_model",
            "size": "qwen_image_size",
            "poll_interval_seconds": "qwen_image_poll_interval_seconds",
            "poll_max_attempts": "qwen_image_poll_max_attempts",
            "api_key": "qwen_image_api_key",
        },
    },
    "video": {
        "jimeng": {
            "base_url": "video_base_url",
            "model": "video_model",
            "size": "video_size",
            "duration": "video_duration",
            "poll_interval_seconds": "video_poll_interval_seconds",
            "poll_max_attempts": "video_poll_max_attempts",
            "api_key": "video_api_key",
        },
        "qwen": {
            "base_url": "qwen_video_base_url",
            "model": "qwen_video_model",
            "size": "qwen_video_size",
            "duration": "qwen_video_duration",
            "poll_interval_seconds": "qwen_video_poll_interval_seconds",
            "poll_max_attempts": "qwen_video_poll_max_attempts",
            "api_key": "qwen_video_api_key",
        },
    },
}


# 【查询模型配置——面向前端】
def read_model_settings(workspace_id: int, db: Session | None = None, settings: Settings | None = None) -> dict:
    settings = settings or get_settings()
    # 1.从数据库查询(当前workspace的)模型配置
    # {
    #    "text": row,
    #    "image": row,
    #    "video": row
    # }
    effective = build_effective_model_settings(workspace_id, db, settings)
    return {
        "text": {
            "base_url": effective["text"]["values"].get("base_url") or "",
            "api_key_masked": effective["text"]["api_key_masked"],
            "has_api_key": effective["text"]["has_api_key"],
            "model": effective["text"]["values"].get("model") or "",
        },
        "image": {
            "provider": effective["image"]["provider"],
            "base_url": effective["image"]["values"].get("base_url") or "",
            "api_key_masked": effective["image"]["api_key_masked"],
            "has_api_key": effective["image"]["has_api_key"],
            "model": effective["image"]["values"].get("model") or "",
            "size": effective["image"]["values"].get("size") or "",
            "poll_interval_seconds": effective["image"]["values"].get("poll_interval_seconds"),
            "poll_max_attempts": effective["image"]["values"].get("poll_max_attempts"),
        },
        "video": {
            "provider": effective["video"]["provider"],
            "base_url": effective["video"]["values"].get("base_url") or "",
            "api_key_masked": effective["video"]["api_key_masked"],
            "has_api_key": effective["video"]["has_api_key"],
            "model": effective["video"]["values"].get("model") or "",
            "size": effective["video"]["values"].get("size") or "",
            "duration": effective["video"]["values"].get("duration"),
            "poll_interval_seconds": effective["video"]["values"].get("poll_interval_seconds"),
            "poll_max_attempts": effective["video"]["values"].get("poll_max_attempts"),
        },
    }


# 【查询模型配置——面向前端的运行时生效配置】
def build_effective_model_settings(
    workspace_id: int,
    db: Session | None = None,
    settings: Settings | None = None,
) -> dict:
    settings = settings or get_settings()
    rows = _read_rows(workspace_id, db)
    text_row = _selected_row(rows, "text", settings, None)
    image_row = _selected_row(rows, "image", settings, None)
    video_row = _selected_row(rows, "video", settings, None)
    text = _effective_text(settings, text_row)
    image = _effective_media(settings, image_row, "image")
    video = _effective_media(settings, video_row, "video")
    return {
        "text": _target_effective_view(
            "text",
            provider="openai_compatible",
            values={"base_url": text.llm_base_url, "model": text.llm_model},
            api_key=text.llm_api_key,
            row=text_row,
            persisted_fields=("base_url", "model", "api_key"),
            test_supported=True,
        ),
        "image": _media_effective_view("image", image, image_row),
        "video": _media_effective_view("video", video, video_row),
        "providers": {
            "image": _provider_templates(settings, "image", image.provider, rows),
            "video": _provider_templates(settings, "video", video.provider, rows),
        },
    }


# 【查询模型配置——面向应用】
def get_runtime_model_settings(workspace_id: int | None = None, db: Session | None = None, settings: Settings | None = None) -> SimpleNamespace:
    settings = settings or get_settings()
    # 从数据库查询(当前workspace的)模型配置
    rows = _read_rows(workspace_id, db)
    # 获取文本模型数据
    text_row = _selected_row(rows, "text", settings, None)
    image_row = _selected_row(rows, "image", settings, None)
    video_row = _selected_row(rows, "video", settings, None)
    text = _effective_text(settings, text_row)
    image = _effective_media(settings, image_row, "image")
    video = _effective_media(settings, video_row, "video")
    image_extensions = _extension_values(settings, image.values, "image", image_row)
    video_extensions = _extension_values(settings, video.values, "video", video_row)
    return SimpleNamespace(
        app_name=settings.app_name,
        database_url=settings.database_url,
        api_cors_origins=settings.api_cors_origins,
        llm_base_url=text.llm_base_url,
        llm_api_key=text.llm_api_key,
        llm_model=text.llm_model,
        image_provider=image.provider,
        image_base_url=image.values.get("base_url"),
        image_api_key=image.values.get("api_key"),
        image_model=image.values.get("model"),
        image_size=image.values.get("size"),
        image_workspace_id=image.values.get("workspace_id"),
        image_poll_interval_seconds=image.values.get("poll_interval_seconds"),
        image_poll_max_attempts=image.values.get("poll_max_attempts"),
        qwen_image_base_url=image.values.get("base_url"),
        qwen_image_api_key=image.values.get("api_key"),
        qwen_image_model=image.values.get("model"),
        qwen_image_size=image.values.get("size"),
        qwen_image_n=image_extensions.get("qwen_image_n"),
        qwen_image_prompt_extend=image_extensions.get("qwen_image_prompt_extend"),
        qwen_image_poll_interval_seconds=image.values.get("poll_interval_seconds"),
        qwen_image_poll_max_attempts=image.values.get("poll_max_attempts"),
        video_provider=video.provider,
        video_base_url=video.values.get("base_url"),
        video_api_key=video.values.get("api_key"),
        video_model=video.values.get("model"),
        video_size=video.values.get("size"),
        video_duration=video.values.get("duration"),
        video_workspace_id=video.values.get("workspace_id"),
        video_poll_interval_seconds=video.values.get("poll_interval_seconds"),
        video_poll_max_attempts=video.values.get("poll_max_attempts"),
        qwen_video_base_url=video.values.get("base_url"),
        qwen_video_api_key=video.values.get("api_key"),
        qwen_video_model=video.values.get("model"),
        qwen_video_size=video.values.get("size"),
        qwen_video_duration=video.values.get("duration"),
        qwen_video_prompt_extend=video_extensions.get("qwen_video_prompt_extend"),
        qwen_video_negative_prompt=video_extensions.get("qwen_video_negative_prompt"),
        qwen_video_shot_type=video_extensions.get("qwen_video_shot_type"),
        qwen_video_watermark=video_extensions.get("qwen_video_watermark"),
        qwen_video_seed=video_extensions.get("qwen_video_seed"),
        qwen_video_poll_interval_seconds=video.values.get("poll_interval_seconds"),
        qwen_video_poll_max_attempts=video.values.get("poll_max_attempts"),
    )


# 【添加/更新模型配置】
def update_model_settings(workspace_id:int,payload: dict, db: Session) -> dict:
    """更新模型配置；集中执行业务校验、状态变更与持久化，并返回可验证结果。"""
    rows = _read_rows(workspace_id, db)
    settings = get_settings()
    for target_name, model_target in TARGETS.items():
        # target_name="text"
        target_payload = payload.get(target_name) or {}
        if not target_payload:
            continue
        # 文本、图片、视频供应商分开保存，避免后续只换图片模型时影响文本生成链路。
        provider = _payload_provider(settings, rows, target_name, target_payload)
        row = _find_row(rows, target_name, provider)
        if row is None:
            row = ModelProviderSetting(
                target=model_target,
                workspace_id=workspace_id,
                provider=provider,
                settings_json={},
            )
            db.add(row)
            rows[(model_target, provider)] = row
        _apply_payload(row, target_name, target_payload)

    db.commit()
    return read_model_settings(workspace_id,db)


def _apply_payload(row: ModelProviderSetting, target_name: str, payload: dict) -> None:
    """应用载荷，统一主流程中的格式、默认值和异常边界。"""
    if target_name == "text":
        row.provider = "openai"
        _set_if_present(row, "base_url", payload, "base_url")
        _set_secret_if_present(row, payload)
        _set_if_present(row, "model", payload, "model")
        return
    _set_if_present(row, "provider", payload, "provider")
    _set_if_present(row, "base_url", payload, "base_url")
    _set_secret_if_present(row, payload)
    _set_if_present(row, "model", payload, "model")
    _set_if_present(row, "size", payload, "size")
    _set_if_present(row, "poll_interval_seconds", payload, "poll_interval_seconds")
    _set_if_present(row, "poll_max_attempts", payload, "poll_max_attempts")
    if target_name == "video":
        _set_if_present(row, "duration", payload, "duration")

def _set_if_present(row: ModelProviderSetting, field: str, payload: dict, payload_field: str) -> None:
    """设置ifpresent，统一主流程中的格式、默认值和异常边界。"""
    if payload_field not in payload:
        return
    value = payload[payload_field]
    if isinstance(value, str):
        value = value.strip() or None
    setattr(row, field, value)

def _set_secret_if_present(row: ModelProviderSetting, payload: dict) -> None:
    """设置密钥ifpresent，统一主流程中的格式、默认值和异常边界。"""
    if "api_key" not in payload:
        return
    value = payload["api_key"]
    if isinstance(value, str):
        value = value.strip()
    # 空字符串表示“不更新密钥”，防止保存表单时把已有供应商 key 意外清空。
    if value:
        row.api_key = value


def _read_rows(
    workspace_id: int | None = None,
    db: Session | None = None,
) -> dict[tuple[ModelTarget, str], ModelProviderSetting]:
    if db is not None:
        return _rows_from_session(db,workspace_id)
    try:
        with SessionLocal() as session:
            return _rows_from_session(session,workspace_id)
    except SQLAlchemyError:
        # 应用启动或迁移前可能还没有配置表，回退环境变量，保证健康检查和初始化脚本可运行。
        return {}

def _rows_from_session( db: Session,workspace_id: int|None = None) -> dict[tuple[ModelTarget, str], ModelProviderSetting]:
    """行from会话，统一主流程中的格式、默认值和异常边界。"""
    if workspace_id is None:
        rows = db.scalars(
            select(ModelProviderSetting)
        ).all()
    else:
        rows = db.scalars(
            select(ModelProviderSetting).where(ModelProviderSetting.workspace_id == workspace_id)
        ).all()
    return {(row.target, row.provider): row for row in rows}


def _find_row(
    rows: dict[tuple[ModelTarget, str], ModelProviderSetting],
    target: str,
    provider: str,
) -> ModelProviderSetting | None:
    return rows.get((TARGETS[target], provider))


def _selected_row(
    rows: dict[tuple[ModelTarget, str], ModelProviderSetting],
    target: str,
    settings: Settings,
    requested_provider: str | None,
) -> ModelProviderSetting | None:
    if target == "text":
        return _find_row(rows, "text", "openai")
    default_provider = _setting_value(settings, f"{target}_provider") or "jimeng"
    provider = requested_provider or default_provider
    row = _find_row(rows, target, provider)
    if row is not None:
        return row
    for (row_target, _row_provider), candidate in rows.items():
        if row_target == TARGETS[target]:
            return candidate
    return None


def _payload_provider(
    settings: Settings,
    rows: dict[tuple[ModelTarget, str], ModelProviderSetting],
    target: str,
    payload: dict,
) -> str:
    if target == "text":
        return "openai"
    requested = payload.get("provider")
    if isinstance(requested, str) and requested.strip():
        return requested.strip()
    current = _selected_row(rows, target, settings, None)
    if current is not None and current.provider:
        return current.provider
    return _setting_value(settings, f"{target}_provider") or "jimeng"

def _effective_text(settings: Settings, row: ModelProviderSetting | None) -> SimpleNamespace:
    return SimpleNamespace(
        llm_base_url=_row_value(row, "base_url", settings.llm_base_url),
        llm_api_key=_row_value(row, "api_key", settings.llm_api_key),
        llm_model=_row_value(row, "model", settings.llm_model),
    )

def _effective_media(settings: Settings, row: ModelProviderSetting | None, target: str) -> SimpleNamespace:
    """按当前 provider 解析图片/视频生效配置。"""
    provider_field = f"{target}_provider"
    default_provider = _setting_value(settings, provider_field) or "jimeng"
    provider = _row_value(row, "provider", default_provider) or "jimeng"
    if provider not in MEDIA_PROVIDERS[target]:
        provider = default_provider if default_provider in MEDIA_PROVIDERS[target] else MEDIA_PROVIDERS[target][0]

    env_map = ENV_FIELD_MAP[target].get(provider, {})
    values: dict[str, Any] = {"provider": provider}
    for field in MEDIA_FIELDS[target].get(provider, []):
        if field == "provider":
            continue
        env_field = env_map.get(field)
        fallback = _setting_value(settings, env_field) if env_field else None
        values[field] = _row_value(row, field, fallback)

    return SimpleNamespace(provider=provider, values=values)


def _setting_value(settings: Settings, field: str | None) -> Any:
    if not field:
        return None
    return getattr(settings, field, None)


def _extension_values(
    settings: Settings,
    values: dict[str, Any],
    target: str,
    row: ModelProviderSetting | None,
) -> dict[str, Any]:
    stored = getattr(row, "settings_json", None) or {}
    return {
        field: _row_value(
            row=SimpleNamespace(**{field: stored.get(field)}),
            field=field,
            fallback=_setting_value(settings, field),
        )
        for field in EXTENSION_FIELDS.get(target, [])
    }


def _target_effective_view(
    target: str,
    *,
    provider: str,
    values: dict,
    api_key: Any,
    row: ModelProviderSetting | None,
    persisted_fields: tuple[str, ...],
    test_supported: bool,
    editable_values: dict | None = None,
) -> dict:
    all_values = {**values, "api_key": api_key}
    missing_fields = [
        field for field in REQUIRED_FIELDS[target]
        if not _has_value(all_values.get(field))
    ]
    configured = not missing_fields
    persisted = row is not None and all(_has_db_value(row, field) for field in persisted_fields)
    missing_labels = [FIELD_LABELS.get(field, field) for field in missing_fields]
    missing_message = "缺少配置，请填写后保存。" if missing_labels else ""
    public_values = {key: value for key, value in values.items() if key != "api_key"}
    return {
        "provider": provider,
        "values": _public_values(public_values),
        "editable_values": _public_values(
            {key: value for key, value in (values if editable_values is None else editable_values).items() if key != "api_key"}
        ),
        "api_key_masked": _mask_secret(api_key),
        "has_api_key": _has_value(api_key),
        "missing_fields": missing_fields,
        "missing_fields_labels": missing_labels,
        "missing_message": missing_message,
        "configured": configured,
        "persisted": persisted,
        "test_supported": test_supported,
        "can_test": test_supported and configured and persisted,
    }


def _media_effective_view(target: str, effective: SimpleNamespace, row: ModelProviderSetting | None) -> dict:
    provider = effective.provider
    if provider not in MEDIA_PROVIDERS[target]:
        raise ValueError(f"Unsupported {target} provider: {provider}")
    provider_fields = MEDIA_FIELDS[target].get(provider, [])
    editable_values = {
        field: value
        for field, value in effective.values.items()
        if field in provider_fields
    }
    return _target_effective_view(
        target,
        provider=provider,
        values=effective.values,
        api_key=effective.values.get("api_key"),
        row=row,
        persisted_fields=tuple(field for field in REQUIRED_FIELDS[target] if field != "api_key"),
        test_supported=True,
        editable_values=editable_values,
    )


def _provider_templates(
    settings: Settings,
    target: str,
    active_provider: str,
    rows: dict[tuple[ModelTarget, str], ModelProviderSetting],
) -> list[dict]:
    templates = []
    for provider in MEDIA_PROVIDERS[target]:
        row = _find_row(rows, target, provider)
        fields = []
        defaults = {}
        for field in MEDIA_FIELDS[target][provider]:
            if field == "provider":
                fields.append({"name": field, "label": FIELD_LABELS[field], "value": provider})
                defaults[field] = provider
                continue
            if field == "api_key":
                fields.append({"name": field, "label": FIELD_LABELS[field], "value": None})
                defaults[field] = None
                continue
            env_field = ENV_FIELD_MAP[target][provider].get(field)
            fallback = _setting_value(settings, env_field) if env_field else None
            value = _row_value(row, field, fallback)
            fields.append({"name": field, "label": FIELD_LABELS[field], "value": _public_value(value)})
            defaults[field] = _public_value(value)
        templates.append({
            "value": provider,
            "label": PROVIDER_LABELS[provider],
            "active": provider == active_provider,
            "fields": fields,
            "defaults": defaults,
        })
    return templates


def _public_values(values: dict) -> dict:
    return {key: _public_value(value) for key, value in values.items()}


def _public_value(value: Any) -> Any:
    if value is None or value == "":
        return None
    return value


def _has_value(value: Any) -> bool:
    if value is None or value == "":
        return False
    return not (isinstance(value, (int, float)) and value <= 0)


def _has_db_value(row: ModelProviderSetting | None, field: str) -> bool:
    return row is not None and _has_value(getattr(row, field, None))

def _row_value(row: ModelProviderSetting | None, field: str, fallback: Any) -> Any:
    """行值，统一主流程中的格式、默认值和异常边界。"""
    if row is None:
        return fallback
    value = getattr(row, field)
    if value is None or value == "":
        return fallback
    return value

def _mask_secret(value: str | None) -> str:
    """脱敏密钥，统一主流程中的格式、默认值和异常边界。"""
    if not value:
        return ""
    if len(value) <= 6:
        return "******"
    if len(value) <= 16:
        return f"{value[:3]}...{value[-3:]}"
    return f"{value[:7]}...{value[-6:]}"

