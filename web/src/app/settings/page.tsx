import { cookies } from "next/headers";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Eye,
  ExternalLink,
  FlaskConical,
  ImageIcon,
  LockKeyhole,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Video,
} from "lucide-react";
import type { ReactNode } from "react";

import { NoticeStack } from "./_components/notice-stack";

import { getCurrentUser, getModelSettings, getUsers } from "@/lib/api";
import { getAuthToken } from "@/lib/session";
import type { ModelSettings, UserAccount } from "@/types";

type SettingsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

type DraftValues = Record<string, string>;
type ModelTarget = keyof ModelSettings;

const fieldClass =
  "mt-2 h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100";

/** 渲染设置中心；服务端读取当前配置和用户权限，并把所有写操作交给现有 route handler。 */
export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const token = await getAuthToken();
  const currentUser = token ? await getCurrentUser(token) : null;
  const canEdit = Boolean(currentUser?.permissions.can_edit);
  const canManageUsers = Boolean(currentUser?.permissions.can_manage_users);
  // 用户列表只有具备管理权限时才请求，避免只读/普通运营账号看到成员管理数据。
  const [settings, users] = await Promise.all([
    getModelSettings(),
    canManageUsers ? getUsers() : Promise.resolve([]),
  ]);
  const params = (await searchParams) ?? {};
  const saveStatus = scalar(params.save);
  const testStatus = scalar(params.status);
  const testTarget = scalar(params.test);
  const testMessage = scalar(params.message);
  const userStatus = scalar(params.user);
  const draft = await readDraftValues(saveStatus);

  if (!settings) {
    return (
      <main className="min-h-screen bg-slate-50 px-5 py-6 text-slate-950 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <BackLink />
          <div className="mt-6 rounded-md border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            设置数据读取失败，请确认后端服务已经启动。
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-6 text-slate-950 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-5 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <BackLink />
            <p className="mt-5 text-sm font-medium text-sky-700">Workspace / Settings Center</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950 sm:text-3xl">
              设置中心
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              模型配置、测试与成员权限统一在这里维护，避免多个设置入口分散。
            </p>
          </div>
          <div className="grid w-full gap-3 sm:grid-cols-3 lg:w-[600px]">
            <StatusPill
              label="文本模型"
              value={settings.text.model || "未配置"}
              active={settings.text.has_api_key && Boolean(settings.text.model)}
            />
            <StatusPill
              label="图片模型"
              value={settings.image.model || "未配置"}
              active={settings.image.has_api_key && Boolean(settings.image.model)}
            />
            <StatusPill
              label="视频模型"
              value={settings.video.model || "未配置"}
              active={settings.video.has_api_key && Boolean(settings.video.model)}
            />
          </div>
        </header>

        <NoticeStack
          saveStatus={saveStatus}
          testStatus={testStatus}
          testTarget={testTarget}
          testMessage={testMessage}
          userStatus={userStatus}
        />

        <section className="flex flex-col gap-5">
          <SettingsSectionHeader
            icon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
            title="模型配置"
            description="服务文本、图片和视频生成能力。配置按当前 Workspace 生效，API Key 只显示脱敏值。"
          />

          <form
            id="model-settings-form"
            action="/settings/update"
            method="post"
            className="grid gap-5 xl:grid-cols-3"
          >
            <TextModelCard settings={settings} draft={draft} disabled={!canEdit} />
            <ImageModelCard settings={settings} draft={draft} disabled={!canEdit} />
            <VideoModelCard settings={settings} draft={draft} disabled={!canEdit} />
          </form>

          {canEdit ? (
            <section className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-md border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-700">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-950">保存并验证配置</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    修改在保存后生效；测试会向后端发起真实连通性请求。
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row lg:flex-wrap lg:justify-end">
                <button
                  type="submit"
                  form="model-settings-form"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  保存配置
                </button>
                <TestButton target="text" label="测试文本" disabled={false} />
                <TestButton target="image" label="测试图片" disabled={false} />
                <TestButton target="video" label="测试视频" disabled={false} />
              </div>
            </section>
          ) : (
            <ReadOnlyNotice message="当前账号为只读权限，模型配置不可修改；保存和测试入口已隐藏。" />
          )}
        </section>

        <div className="border-t border-slate-200 pt-6" />

        <section className="flex flex-col gap-5">
          <SettingsSectionHeader
            icon={<Users className="h-4 w-4" aria-hidden="true" />}
            title="账号与权限"
            description="管理谁可以编辑模型、管理成员或确认投放动作。此区域独立于上方模型表单保存。"
            aside={
              <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                管理员功能
              </span>
            }
          />

          {canManageUsers ? (
            <UserManagementPanel users={users} />
          ) : (
            <ReadOnlyNotice message="当前账号没有用户管理权限，成员列表和创建入口已隐藏。" />
          )}
        </section>
      </div>
    </main>
  );
}

/** 读取保存失败后的短时效草稿；API Key 永远不写入 Cookie。 */
async function readDraftValues(saveStatus?: string): Promise<DraftValues> {
  if (saveStatus !== "error") return {};
  const cookieStore = await cookies();
  const raw = cookieStore.get("eo_model_settings_draft")?.value;
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([name, value]) => isDraftField(name) && typeof value === "string"),
    ) as DraftValues;
  } catch {
    return {};
  }
}

function isDraftField(name: string): boolean {
  return (
    !name.endsWith("_api_key") &&
    (name.startsWith("text_") || name.startsWith("image_") || name.startsWith("video_"))
  );
}

/** 渲染文本模型配置卡片。 */
function TextModelCard({
  settings,
  draft,
  disabled,
}: {
  settings: ModelSettings;
  draft: DraftValues;
  disabled: boolean;
}) {
  return (
    <ModelCard
      id="text-model"
      icon={<Bot className="h-5 w-5" aria-hidden="true" />}
      title="文本模型"
      subtitle="用于诊断、创意方案、复盘和投放建议。"
      tone="bg-slate-950"
      badge="OpenAI 兼容"
    >
      <fieldset disabled={disabled} className="space-y-4">
        <TextInput
          id="text_base_url"
          label="Base URL"
          value={draftValue(draft, settings.text.base_url, "text_base_url")}
          placeholder="https://api.deepseek.com"
          type="url"
          required
        />
        <TextInput
          id="text_model"
          label="Model"
          value={draftValue(draft, settings.text.model, "text_model")}
          placeholder="deepseek-flash"
          required
        />
        <SecretInput
          id="text_api_key"
          label="API Key"
          masked={settings.text.api_key_masked}
          hasKey={settings.text.has_api_key}
        />
      </fieldset>
    </ModelCard>
  );
}

/** 渲染图片模型配置卡片。 */
function ImageModelCard({
  settings,
  draft,
  disabled,
}: {
  settings: ModelSettings;
  draft: DraftValues;
  disabled: boolean;
}) {
  return (
    <ModelCard
      id="image-model"
      icon={<ImageIcon className="h-5 w-5" aria-hidden="true" />}
      title="图片模型"
      subtitle="用于主图方案的一键出图。"
      tone="bg-sky-700"
      badge="异步任务"
    >
      <fieldset disabled={disabled} className="space-y-4">
        <TextInput
          id="image_provider"
          label="Provider"
          value={draftValue(draft, settings.image.provider, "image_provider")}
          placeholder="dashscope"
          required
        />
        <TextInput
          id="image_model"
          label="Model"
          value={draftValue(draft, settings.image.model, "image_model")}
          placeholder="wan2.6-t2i"
          required
        />
        <TextInput
          id="image_base_url"
          label="Base URL"
          value={draftValue(draft, settings.image.base_url, "image_base_url")}
          placeholder="https://dashscope.aliyuncs.com/api/v1"
          type="url"
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            id="image_size"
            label="输出尺寸"
            value={draftValue(draft, settings.image.size, "image_size")}
            placeholder="1280*1280"
          />
          <TextInput
            id="image_workspace_id"
            label="业务空间 ID"
            value={draftValue(draft, settings.image.workspace_id, "image_workspace_id")}
            placeholder="可留空"
          />
          <NumberInput
            id="image_poll_interval_seconds"
            label="轮询间隔（秒）"
            value={draftValue(draft, String(settings.image.poll_interval_seconds), "image_poll_interval_seconds")}
          />
          <NumberInput
            id="image_poll_max_attempts"
            label="最大轮询次数"
            value={draftValue(draft, String(settings.image.poll_max_attempts), "image_poll_max_attempts")}
          />
        </div>
        <SecretInput
          id="image_api_key"
          label="API Key"
          masked={settings.image.api_key_masked}
          hasKey={settings.image.has_api_key}
        />
      </fieldset>
    </ModelCard>
  );
}

/** 渲染视频模型配置卡片。 */
function VideoModelCard({
  settings,
  draft,
  disabled,
}: {
  settings: ModelSettings;
  draft: DraftValues;
  disabled: boolean;
}) {
  return (
    <ModelCard
      id="video-model"
      icon={<Video className="h-5 w-5" aria-hidden="true" />}
      title="视频模型"
      subtitle="用于短视频脚本的一键成片。"
      tone="bg-indigo-600"
      badge="异步任务"
    >
      <fieldset disabled={disabled} className="space-y-4">
        <TextInput
          id="video_provider"
          label="Provider"
          value={draftValue(draft, settings.video.provider, "video_provider")}
          placeholder="dashscope"
          required
        />
        <TextInput
          id="video_model"
          label="Model"
          value={draftValue(draft, settings.video.model, "video_model")}
          placeholder="wan2.6-t2v"
          required
        />
        <TextInput
          id="video_base_url"
          label="Base URL"
          value={draftValue(draft, settings.video.base_url, "video_base_url")}
          placeholder="https://dashscope.aliyuncs.com/api/v1"
          type="url"
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            id="video_size"
            label="输出尺寸"
            value={draftValue(draft, settings.video.size, "video_size")}
            placeholder="1280*720"
          />
          <NumberInput
            id="video_duration"
            label="时长（秒）"
            value={draftValue(draft, String(settings.video.duration), "video_duration")}
          />
          <TextInput
            id="video_workspace_id"
            label="业务空间 ID"
            value={draftValue(draft, settings.video.workspace_id, "video_workspace_id")}
            placeholder="可留空"
          />
          <NumberInput
            id="video_poll_interval_seconds"
            label="轮询间隔（秒）"
            value={draftValue(draft, String(settings.video.poll_interval_seconds), "video_poll_interval_seconds")}
          />
          <NumberInput
            id="video_poll_max_attempts"
            label="最大轮询次数"
            value={draftValue(draft, String(settings.video.poll_max_attempts), "video_poll_max_attempts")}
          />
        </div>
        <SecretInput
          id="video_api_key"
          label="API Key"
          masked={settings.video.api_key_masked}
          hasKey={settings.video.has_api_key}
        />
      </fieldset>
    </ModelCard>
  );
}

/** 渲染 ModelCard 组件，集中展示模型配置卡片所需的数据、状态和操作入口。 */
function ModelCard({
  id,
  icon,
  title,
  subtitle,
  tone,
  badge,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  tone: string;
  badge: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="flex flex-col rounded-md border border-slate-200 bg-white p-5 transition hover:border-slate-300">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white ${tone}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{subtitle}</p>
        </div>
      </div>
      <span className="mt-4 w-fit rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
        {badge}
      </span>
      <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>
    </section>
  );
}

/** 渲染 ReadOnlyNotice 组件，集中展示只读权限提示。 */
function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <Eye className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/** 渲染 SettingsSectionHeader 组件，明确区分设置中心内的不同管理域。 */
function SettingsSectionHeader({
  icon,
  title,
  description,
  aside,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
          {icon}
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-950">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
        </div>
      </div>
      {aside}
    </div>
  );
}

/** 渲染 UserManagementPanel 组件，集中展示用户管理面板所需的数据、状态和操作入口。 */
function UserManagementPanel({ users }: { users: UserAccount[] }) {
  return (
    <section id="user-management" className="rounded-md border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-sky-700 text-white">
          <Users className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-950">团队成员</h3>
          <p className="mt-1 text-sm text-slate-500">添加成员，并按角色授予对应操作权限。</p>
        </div>
      </div>

      <form
        action="/settings/users/create"
        method="post"
        className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr_180px_180px_auto] lg:items-end"
      >
        <TextInput id="email" label="邮箱" value="" placeholder="ops@example.com" type="email" required />
        <TextInput id="display_name" label="姓名" value="" placeholder="运营同学" required />
        <RoleSelect />
        <label className="block">
          <span className="text-sm font-medium text-slate-700">初始密码</span>
          <input
            id="password"
            name="password"
            type="password"
            minLength={8}
            placeholder="可留空"
            className={fieldClass}
          />
        </label>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-md bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
        >
          添加用户
        </button>
      </form>

      <div className="mt-5 overflow-hidden rounded-md border border-slate-200">
        <div className="hidden grid-cols-[1fr_120px_120px_1.2fr] bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500 sm:grid">
          <span>用户</span>
          <span>角色</span>
          <span>状态</span>
          <span>权限</span>
        </div>
        {users.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500">
            暂无用户。先添加 owner 或 operator，再逐步接入登录鉴权。
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {users.map((user) => (
              <div key={user.id} className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[1fr_120px_120px_1.2fr] sm:items-center">
                <div>
                  <p className="font-medium text-slate-950">{user.display_name}</p>
                  <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                </div>
                <span className="text-slate-700 sm:hidden">角色：{roleLabel(user.role)}</span>
                <span className="hidden text-slate-700 sm:inline">{roleLabel(user.role)}</span>
                <span className="text-slate-700 sm:hidden">
                  状态：{user.status === "active" ? "启用" : "停用"}
                </span>
                <span className="hidden text-slate-700 sm:inline">
                  {user.status === "active" ? "启用" : "停用"}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {permissionBadges(user).map((badge) => (
                    <span key={badge} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** 渲染 BackLink 组件，集中展示返回链接所需的数据、状态和操作入口。 */
function BackLink() {
  return (
    <Link
      href="/"
      className="inline-flex h-9 items-center gap-2 text-sm text-slate-600 transition hover:text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      返回商品池
    </Link>
  );
}

/** 渲染 StatusPill 组件，集中展示状态pill所需的数据、状态和操作入口。 */
function StatusPill({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-slate-200 bg-white px-4 py-3">
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${active ? "bg-emerald-500" : "bg-slate-300"}`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-900" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

/** 渲染 TextInput 组件，集中展示文本input所需的数据、状态和操作入口。 */
function TextInput({
  id,
  label,
  value,
  placeholder,
  type = "text",
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  type?: "text" | "url" | "email";
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        placeholder={placeholder}
        required={required}
        className={fieldClass}
      />
    </label>
  );
}

/** 渲染 NumberInput 组件，集中展示数值input所需的数据、状态和操作入口。 */
function NumberInput({
  id,
  label,
  value,
}: {
  id: string;
  label: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input
        id={id}
        name={id}
        type="number"
        min="1"
        value={value}
        required
        className={fieldClass}
      />
    </label>
  );
}

/** 渲染 SecretInput 组件，集中展示密钥输入所需的数据、状态和操作入口。 */
function SecretInput({
  id,
  label,
  masked,
  hasKey,
}: {
  id: string;
  label: string;
  masked: string;
  hasKey: boolean;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
        {label}
        <LockKeyhole className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      </span>
      <input
        id={id}
        name={id}
        type="password"
        autoComplete="new-password"
        placeholder={masked ? `当前：${masked}，留空保持不变` : "粘贴 API Key"}
        className={fieldClass}
      />
      <span className={`mt-1.5 block text-xs ${hasKey ? "text-emerald-700" : "text-amber-700"}`}>
        {hasKey ? "已检测到密钥；留空保存不会覆盖。" : "尚未配置密钥；留空保存不会写入新密钥。"}
      </span>
    </label>
  );
}

/** 渲染 RoleSelect 组件，集中展示角色选择所需的数据、状态和操作入口。 */
function RoleSelect() {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">角色</span>
      <select name="role" defaultValue="operator" className={fieldClass}>
        <option value="owner">Owner</option>
        <option value="operator">Operator</option>
        <option value="viewer">Viewer</option>
      </select>
    </label>
  );
}

/** 渲染 TestButton 组件，集中展示测试按钮所需的数据、状态和操作入口。 */
function TestButton({
  target,
  label,
  disabled,
}: {
  target: ModelTarget;
  label: string;
  disabled: boolean;
}) {
  return (
    <form action="/settings/test" method="post">
      <input type="hidden" name="target" value={target} />
      <button
        type="submit"
        disabled={disabled}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        <FlaskConical className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    </form>
  );
}

/** 草稿值与后端值合并；保存失败时优先展示用户刚输入过的内容。 */
function draftValue(draft: DraftValues, currentValue: string, name: string): string {
  return Object.hasOwn(draft, name) ? draft[name] : currentValue;
}

/** 标量，把不可信表单或 JSON 值转换为页面逻辑可安全使用的类型。 */
function scalar(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** 把角色状态映射为中文显示文本，保持页面口径一致。 */
function roleLabel(role: UserAccount["role"]): string {
  if (role === "owner") return "Owner";
  if (role === "viewer") return "Viewer";
  return "Operator";
}

/** 权限badges，封装当前页面重复使用的转换或展示规则，并统一处理空值边界。 */
function permissionBadges(user: UserAccount): string[] {
  const badges = ["可查看"];
  if (user.permissions.can_edit) badges.push("可编辑");
  if (user.permissions.can_manage_users) badges.push("管理用户");
  if (user.permissions.can_confirm_ad_actions) badges.push("确认投放");
  return badges;
}
