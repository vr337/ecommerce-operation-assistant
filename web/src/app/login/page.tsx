import { ArrowLeft, BarChart3, CheckCircle2, LockKeyhole, Sparkles } from "lucide-react";
import Link from "next/link";

type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** 渲染登录页面；品牌区只补充轻量层次，不增加整张卡片的高度。 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {};
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fb] px-5 py-10 text-slate-950">
      <section className="grid w-full max-w-4xl overflow-hidden ui-panel border border-slate-200 bg-white shadow-sm lg:grid-cols-[0.85fr_1fr]">
        <div className="relative hidden overflow-hidden bg-blue-950 p-8 text-white lg:flex lg:items-center">
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" aria-hidden="true" />
          <div className="relative w-full">
            <span className="inline-flex h-10 w-10 items-center justify-center ui-panel bg-white/10 ring-1 ring-white/20">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-5 font-mono text-[11px] tracking-[0.16em] text-blue-300">ECOMMERCE OPERATIONS</p>

            <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4" aria-hidden="true">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-blue-100/80">运营闭环</span>
                <span className="inline-flex h-6 items-center rounded-full bg-emerald-400/15 px-2 text-[10px] text-emerald-200">已连接</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="rounded-xl border border-white/10 bg-slate-950/15 p-2.5">
                    <span className="block h-1.5 w-7 rounded-full bg-white/20" />
                    <span className="mt-2 block h-3.5 w-10 rounded bg-blue-200/25" />
                  </div>
                ))}
              </div>
              <div className="mt-3 flex h-16 items-end gap-1.5">
                {[38, 62, 46, 72, 54, 82, 68].map((height, index) => (
                  <span
                    key={`${height}-${index}`}
                    className="flex-1 rounded-t bg-gradient-to-t from-blue-500/25 to-cyan-300/70"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 text-xs text-blue-100/75">
              <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-blue-300" />智能诊断</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />人工确认</span>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center ui-panel bg-blue-900 text-white">
              <LockKeyhole className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-blue-700">Ecommerce Operation Assistant</p>
              <h1 className="text-xl font-semibold">登录工作台</h1>
            </div>
          </div>

          {error ? (
            <div className="mt-5 ui-panel border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              邮箱或密码不正确，或者账号已停用。
            </div>
          ) : null}

          <form action="/login/submit" method="post" className="mt-7 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">邮箱</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                className="mt-2 h-11 w-full ui-panel border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                placeholder="owner@example.com"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-700">密码</span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="mt-2 h-11 w-full ui-panel border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                placeholder="输入密码"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center ui-panel bg-blue-900 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 active:translate-y-px"
            >
              登录
            </button>
          </form>

          <Link href="/" className="mt-5 inline-flex h-10 items-center gap-2 text-sm text-slate-500 hover:text-blue-800">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回首页
          </Link>
        </div>
      </section>
    </main>
  );
}
