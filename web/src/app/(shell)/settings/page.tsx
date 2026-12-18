import { cookies } from "next/headers";
import {
  Bot,
  Eye,
  ExternalLink,
  ImageIcon,
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Video,
} from "lucide-react";
import type { ReactNode } from "react";
import ProviderFields from "./_components/provider-fields";
import ModelSettingsActions from "./_components/model-settings-actions";

import { NoticeStack } from "./_components/notice-stack";

import { getCurrentUser, getEffectiveModelSettings, getUsers } from "@/lib/api";
import { getAuthToken } from "@/lib/session";
import type {
  EffectiveModelSettings,
  EffectiveModelSettingsResponse,
  UserAccount,
} from "@/types";

type SettingsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

type DraftValues = Record<string, string>;
type MediaTarget = "image" | "video";
const fieldClass =
  "mt-2 h-11 w-full ui-panel border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

/** 渲染设置中心；服务端读取当前配置和用户权限，并把所有写操作交给现有 route handler。 */
export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const token = await getAuthToken();
  const currentUser = token ? await getCurrentUser(token) : null;
  const canEdit = Boolean(currentUser?.permissions.can_edit);
  const canManageUsers = Boolean(currentUser?.permissions.can_manage_users);
  // 用户列表只有具备管理权限时才请求，避免只读/普通运营账号看到成员管理数据。
  const [settings, users] = await Promise.all([
    getEffectiveModelSettings(),
    canManageUsers ? getUsers() : Promise.resolve([]),
  ]);
  const params = (await searchParams) ?? {};
  const saveStatus = scalar(params.save);
  const userStatus = scalar(params.user);
  const testStatus = scalar(params.status);
  const testTarget = scalar(params.test);
  const testMessage = scalar(params.message);
  const draft = await readDraftValues(saveStatus);

  if (!settings) {
    return (
      <main className="min-h-screen text-slate-950">
        <div className="mx-auto max-w-5xl">
          <div className="mt-6 ui-panel border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            设置数据读取失败，请确认后端服务已经启动。
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen text-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col gap-5 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs font-medium tracking-widest text-blue-700">WORKSPACE / SETTINGS</p>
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
              value={String(settings.text.values.model ?? "") || "未配置"}
              active={settings.text.configured}
            />
            <StatusPill
              label="图片模型"
              value={String(settings.image.values.model ?? "") || "未配置"}
              active={settings.image.configured}
            />
            <StatusPill
              label="视频模型"
              value={String(settings.video.values.model ?? "") || "未配置"}
              active={settings.video.configured}
            />
          </div>
        </header>

        <NoticeStack
          saveStatus={saveStatus}
          userStatus={userStatus}
          testStatus={testStatus}
          testTarget={testTarget}
          testMessage={testMessage}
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
            <TextModelCard settings={settings.text} draft={draft} disabled={!canEdit} />
            <MediaModelCard target="image" settings={settings} draft={draft} disabled={!canEdit} />
            <MediaModelCard target="video" settings={settings} draft={draft} disabled={!canEdit} />
          </form>

          {canEdit ? (
            <section className="sticky bottom-4 z-20 flex flex-col gap-3 ui-panel border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center ui-panel bg-sky-50 text-blue-700">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-950">保存并验证配置</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    修改在保存后生效；测试会向后端发起真实连通性请求。
                  </p>
                </div>
              </div>
              <ModelSettingsActions
                canTestText={settings.text.can_test}
                canTestImage={settings.image.can_test}
                canTestVideo={settings.video.can_test}
                formId="model-settings-form"
              />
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
              <span className="inline-flex h-8 items-center gap-1.5 ui-panel border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600">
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
  settings: EffectiveModelSettings;
  draft: DraftValues;
  disabled: boolean;
}) {
  return (
    <ModelCard
      id="text-model"
      icon={<Bot className="h-5 w-5" aria-hidden="true" />}
      title="文本模型"
      subtitle="用于诊断、创意方案、复盘和投放建议。"
      tone="bg-blue-900"
      badge="OpenAI 兼容"
    >
      <fieldset disabled={disabled} className="space-y-4">
        <TextInput
          id="text_base_url"
          label="Base URL"
          value={draftValue(draft, stringValue(settings.values.base_url), "text_base_url")}
          placeholder=""
          type="url"
          required
        />
        <TextInput
          id="text_model"
          label="Model"
          value={draftValue(draft, stringValue(settings.values.model), "text_model")}
          placeholder=""
          required
        />
        <SecretInput
          id="text_api_key"
          label="API Key"
          masked={settings.api_key_masked}
          hasKey={settings.has_api_key}
        />
        {settings.missing_message ? <MissingHint message={settings.missing_message} /> : null}
      </fieldset>
    </ModelCard>
  );
}

/** 渲染图片/视频模型配置卡片；字段由后端 provider 模板决定。 */
function MediaModelCard({
  target,
  settings,
  draft,
  disabled,
}: {
  target: MediaTarget;
  settings: EffectiveModelSettingsResponse;
  draft: DraftValues;
  disabled: boolean;
}) {
  const effective = settings[target];
  const templates = settings.providers[target] ?? [];

  return (
    <ModelCard
      id={`${target}-model`}
      icon={target === "image" ? <ImageIcon className="h-5 w-5" aria-hidden="true" /> : <Video className="h-5 w-5" aria-hidden="true" />}
      title={target === "image" ? "图片模型" : "视频模型"}
      subtitle={target === "image" ? "用于主图方案的一键出图。" : "用于短视频脚本的一键成片。"}
      tone={target === "image" ? "bg-blue-700" : "bg-indigo-600"}
      badge="异步任务"
    >
      <fieldset disabled={disabled} className="ui-field-grid animate-content-enter space-y-4" key={`${target}-${effective.provider}`}>
        <ProviderFields
          target={target}
          initialProvider={effective.provider}
          templates={templates}
          draft={draft}
        />
        <SecretInput
          id={`${target}_api_key`}
          label="API Key"
          masked={effective.api_key_masked}
          hasKey={effective.has_api_key}
        />
        {effective.missing_message ? <MissingHint message={effective.missing_message} /> : null}
      </fieldset>
    </ModelCard>
  );
}

/** 渲染缺失配置提示，不展示来源，只提示用户填写。 */
function MissingHint({ message }: { message: string }) {
  return (
    <p className="ui-panel border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
      {message}
    </p>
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
    <section id={id} className="flex flex-col ui-panel border border-slate-200 bg-white p-5 transition hover:border-slate-300">
      <div className="flex items-start gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center ui-panel text-white ${tone}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{subtitle}</p>
        </div>
      </div>
      <span className="mt-4 w-fit ui-panel bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
        {badge}
      </span>
      <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>
    </section>
  );
}

/** 渲染 ReadOnlyNotice 组件，集中展示只读权限提示。 */
function ReadOnlyNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 ui-panel border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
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
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center ui-panel bg-slate-100 text-slate-600">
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
    <section id="user-management" className="ui-panel border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center ui-panel bg-blue-700 text-white">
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
          className="inline-flex h-11 items-center justify-center ui-panel bg-blue-900 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
        >
          添加用户
        </button>
      </form>

      <div className="mt-5 overflow-hidden ui-panel border border-slate-200">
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
                    <span key={badge} className="ui-panel bg-slate-100 px-2 py-1 text-xs text-slate-600">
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

/** 渲染 StatusPill 组件，集中展示状态pill所需的数据、状态和操作入口。 */

function StatusPill({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <div className="flex items-start gap-3 ui-panel border border-slate-200 bg-white px-4 py-3">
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
        defaultValue={value}
        placeholder={placeholder}
        required={required}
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
        placeholder={masked ? `当前：${masked}，留空保持不变` : hasKey ? "留空保持不变" : ""}
        className={fieldClass}
      />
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

/** 草稿值与后端值合并；保存失败时优先展示用户刚输入过的内容。 */
function draftValue(draft: DraftValues, currentValue: string, name: string): string {
  return Object.hasOwn(draft, name) ? draft[name] : currentValue;
}

/** 把后端生效值安全地转换为表单显示值；空值保持空。 */
function stringValue(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  return String(value);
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
