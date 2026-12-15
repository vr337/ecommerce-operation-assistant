import { ArrowLeft, ChartNoAxesCombined, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";

type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** 渲染登录页面；在服务端加载业务数据，并把交互交给对应表单或客户端组件。 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = (await searchParams) ?? {};
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fb] px-5 py-10 text-slate-950">
      <section className="grid w-full max-w-5xl overflow-hidden ui-panel border border-slate-200 bg-white shadow-sm lg:grid-cols-[1.05fr_0.95fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-blue-950 p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-500/25 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <span className="inline-flex h-11 w-11 items-center justify-center ui-panel bg-white/10 ring-1 ring-white/20">
              <ChartNoAxesCombined className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-8 font-mono text-xs tracking-[0.18em] text-blue-300">ECOMMERCE OPERATIONS</p>
            <h2 className="mt-3 max-w-md text-3xl font-semibold leading-tight">
              
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-blue-100/80">
              
            </p>
          </div>
          <div className="relative mt-12 grid gap-3">
            {[
              { icon: Sparkles, title: "", detail: "" },
              { icon: ShieldCheck, title: "", detail: "" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-center gap-3 ui-panel border border-white/10 bg-white/5 p-4">
                  <Icon className="h-5 w-5 shrink-0 text-blue-300" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-blue-100/70">{item.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 sm:p-10">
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

          <form action="/login/submit" method="post" className="mt-8 space-y-5">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">邮箱</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="username"
                className="mt-2 h-12 w-full ui-panel border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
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
                className="mt-2 h-12 w-full ui-panel border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                placeholder="输入密码"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-12 w-full items-center justify-center ui-panel bg-blue-900 px-4 text-sm font-semibold text-white transition hover:bg-blue-800 active:translate-y-px"
            >
              登录
            </button>
          </form>

          <Link href="/" className="mt-6 inline-flex h-11 items-center gap-2 text-sm text-slate-500 hover:text-blue-800">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            返回首页
          </Link>
        </div>
      </section>
    </main>
  );
}
