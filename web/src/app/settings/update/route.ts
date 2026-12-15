import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";

import { API_BASE_URL } from "@/lib/api";
import { authHeaders } from "@/lib/session";

const MODEL_SETTINGS_DRAFT_COOKIE_NAME = "eo_model_settings_draft";
const DRAFT_COOKIE_MAX_AGE_SECONDS = 60 * 10;

/** 处理模型设置/更新请求：读取表单和路径参数，调用后端 API，并按结果响应或重定向。 */
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  // 设置表单按 text/image/video 分组提交；空 API Key 由后端解释为“保持原密钥不变”。
  const body = {
    text: {
      base_url: value(formData, "text_base_url"),
      api_key: value(formData, "text_api_key"),
      model: value(formData, "text_model"),
    },
    image: {
      provider: value(formData, "image_provider"),
      base_url: value(formData, "image_base_url"),
      api_key: value(formData, "image_api_key"),
      model: value(formData, "image_model"),
      size: value(formData, "image_size"),
      workspace_id: value(formData, "image_workspace_id"),
      poll_interval_seconds: numberValue(formData, "image_poll_interval_seconds"),
      poll_max_attempts: numberValue(formData, "image_poll_max_attempts"),
    },
    video: {
      provider: value(formData, "video_provider"),
      base_url: value(formData, "video_base_url"),
      api_key: value(formData, "video_api_key"),
      model: value(formData, "video_model"),
      size: value(formData, "video_size"),
      duration: numberValue(formData, "video_duration"),
      workspace_id: value(formData, "video_workspace_id"),
      poll_interval_seconds: numberValue(formData, "video_poll_interval_seconds"),
      poll_max_attempts: numberValue(formData, "video_poll_max_attempts"),
    },
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/model-settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify(body),
    });
  } catch {
    response = new Response(null, { status: 503 });
  }

  const cookieStore = await cookies();
  if (response.ok) {
    cookieStore.delete(MODEL_SETTINGS_DRAFT_COOKIE_NAME);
    redirect("/settings?save=ok");
  }

  cookieStore.set(MODEL_SETTINGS_DRAFT_COOKIE_NAME, JSON.stringify(buildDraft(formData)), {
    httpOnly: false,
    sameSite: "lax",
    path: "/settings",
    maxAge: DRAFT_COOKIE_MAX_AGE_SECONDS,
  });

  // 保存结果通过 URL 参数回显，非密钥草稿仅保存到短时效 Cookie，不放进 URL。
  redirect("/settings?save=error");
}

/** 值，把不可信表单或 JSON 值转换为页面逻辑可安全使用的类型。 */
function value(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/** 数值值，把不可信表单或 JSON 值转换为页面逻辑可安全使用的类型。 */
function numberValue(formData: FormData, name: string) {
  const raw = value(formData, name);
  return raw ? Number(raw) : undefined;
}

/** 构建失败回显草稿，只保留已配置的非密钥字段，避免 Cookie 过大或夹带未知数据。 */
function buildDraft(formData: FormData): Record<string, string> {
  const draft: Record<string, string> = {};
  for (const [name, entry] of formData.entries()) {
    if (typeof entry !== "string" || !isDraftField(name)) continue;
    draft[name] = entry.trim().slice(0, 1024);
  }
  return draft;
}

/** 判断是否为允许回显的字段，密钥和用户管理表单永远不进入草稿 Cookie。 */
function isDraftField(name: string): boolean {
  if (name.endsWith("_api_key")) return false;
  return Object.hasOwn(draftFields, name);
}

const draftFields: Record<string, true> = {
  text_base_url: true,
  text_model: true,
  image_provider: true,
  image_model: true,
  image_base_url: true,
  image_size: true,
  image_workspace_id: true,
  image_poll_interval_seconds: true,
  image_poll_max_attempts: true,
  video_provider: true,
  video_model: true,
  video_base_url: true,
  video_size: true,
  video_duration: true,
  video_workspace_id: true,
  video_poll_interval_seconds: true,
  video_poll_max_attempts: true,
};


