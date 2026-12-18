"use client";

import {
  Bot,
  ChartNoAxesCombined,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ActionProgressOverlay } from "@/components/action-progress-overlay";

const navigation = [
  { href: "/", label: "工作台", icon: LayoutDashboard },
  { href: "/imports", label: "导入中心", icon: FileSpreadsheet },
  { href: "/agent", label: "Agent 中心", icon: Bot },
  { href: "/settings", label: "设置中心", icon: Settings },
];

type Crumb = { label: string; href?: string };

function buildBreadcrumbs(pathname: string): Crumb[] {
  if (pathname === "/") return [];
  const generationJobMatch = pathname.match(/^\/products\/([^/]+)\/generation-jobs\/[^/]+$/);
  if (generationJobMatch) {
    return [
      { label: "商品池", href: "/#product-pool" },
      { label: "商品详情", href: `/products/${generationJobMatch[1]}` },
      { label: "生成任务" },
    ];
  }
  if (pathname.startsWith("/products/")) {
    return [
      { label: "商品池", href: "/#product-pool" },
      { label: "商品详情" },
    ];
  }
  if (pathname.startsWith("/stores/")) return [{ label: "店铺详情" }];
  if (pathname.startsWith("/imports")) return [{ label: "导入中心" }];
  if (pathname.startsWith("/agent")) return [{ label: "Agent 中心" }];
  if (pathname.startsWith("/settings")) return [{ label: "设置中心" }];
  return [];
}

/** 统一应用外壳：桌面端固定导航，移动端使用可访问的抽屉。 */
export function AppShell({ children, userLabel }: { children: ReactNode; userLabel?: string | null }) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const navigationKey = `${pathname}?${searchParams.toString()}`;
  const contentKey = pathname;
  const [open, setOpen] = useState(false);
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const breadcrumbs = buildBreadcrumbs(pathname);
  const drawerOpen = open && openPathname === pathname;

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  useEffect(() => {
    const key = `app-shell-scroll:${navigationKey}`;
    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      const button = target instanceof Element ? target.closest("button[type='submit'], button:not([type])") : null;
      if (!button?.closest("form")) return;
      sessionStorage.setItem(key, String(window.scrollY));
    };
    const saved = Number(sessionStorage.getItem(key) ?? 0);
    if (saved > 0) {
      window.scrollTo({ top: saved, behavior: "instant" });
      sessionStorage.removeItem(key);
    }
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [navigationKey]);

  const currentUser = userLabel;

  return (
    <div className="app-shell">
      <ActionProgressOverlay />
      <aside className="app-sidebar">
        <Link href="/" className="app-brand" aria-label="返回工作台首页">
          <span className="app-brand-mark" aria-hidden="true">
            <ChartNoAxesCombined className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="app-brand-title">运营助手</span>
            <span className="app-brand-subtitle">Ecommerce Ops</span>
          </span>
        </Link>

        <nav className="app-nav" aria-label="主导航">
          <p className="app-nav-caption">工作区</p>
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" || pathname.startsWith("/products/") || pathname.startsWith("/stores/") : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`app-nav-item ${active ? "is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span>{item.label}</span>
                {active ? <span className="app-nav-indicator" aria-hidden="true" /> : null}
              </Link>
            );
          })}
        </nav>

        <div className="app-sidebar-footer">
          <div className="app-sync-dot" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold text-slate-700">Workspace 已连接</p>
            <p className="mt-1 text-[11px] text-slate-500">运营数据与任务状态持续同步</p>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-topbar-leading">
            <button
              ref={menuButtonRef}
              type="button"
              className="app-icon-button app-menu-button"
              onClick={() => {
                setOpenPathname(pathname);
                setOpen(true);
              }}
              aria-label="打开主导航"
              aria-expanded={drawerOpen}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <nav className="app-topbar-breadcrumb" aria-label="面包屑导航">
              <Link href="/" className="app-crumb-home" aria-label="返回工作台首页">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>工作台</span>
              </Link>
              {breadcrumbs.map((crumb, index) => (
                <span className="app-crumb-part" key={`${crumb.label}-${index}`}>
                  <span className="app-crumb-separator" aria-hidden="true">/</span>
                  {crumb.href && index < breadcrumbs.length - 1 ? (
                    <Link href={crumb.href} className="app-crumb-link">{crumb.label}</Link>
                  ) : (
                    <span className="app-crumb-current" aria-current="page">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          </div>
          <div className="app-topbar-actions flex items-center gap-2">
            <span className="app-topbar-hint">数据驱动的单品运营闭环</span>
            {currentUser ? (
              <span className="app-topbar-account">
                <span className="app-topbar-avatar" aria-hidden="true">
                  {currentUser.slice(0, 1).toUpperCase()}
                </span>
                {currentUser}
              </span>
            ) : null}
            {pathname === "/login" ? null : currentUser ? (
              <form action="/logout" method="post">
                <button type="submit" className="app-topbar-action is-secondary logout">退出</button>
              </form>
            ) : (
              <Link href="/login" className="app-topbar-action is-secondary">登录</Link>
            )}
            <Link href="/agent" className="app-topbar-action">Agent 中心</Link>
          </div>
        </header>

        <div className="app-content" key={contentKey} data-navigation-key={navigationKey}>{children}</div>
      </div>

      {drawerOpen ? (
        <div className="app-drawer-layer" role="presentation">
          <button
            type="button"
            className="app-drawer-scrim"
            onClick={() => setOpen(false)}
            aria-label="关闭主导航"
          />
          <aside className="app-drawer" role="dialog" aria-modal="true" aria-label="主导航">
            <div className="app-drawer-head">
              <span className="app-brand-title">主导航</span>
              <button
                ref={closeButtonRef}
                type="button"
                className="app-icon-button"
                onClick={() => {
                  setOpen(false);
                  menuButtonRef.current?.focus();
                }}
                aria-label="关闭主导航"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="app-nav" aria-label="移动端主导航">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" || pathname.startsWith("/products/") || pathname.startsWith("/stores/") : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`app-nav-item ${active ? "is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="app-drawer-footer">
              {currentUser ? (
                <div className="app-drawer-account">
                  <span className="app-topbar-avatar" aria-hidden="true">
                    {currentUser.slice(0, 1).toUpperCase()}
                  </span>
                  <span>{currentUser}</span>
                </div>
              ) : null}
              {currentUser ? (
                <form action="/logout" method="post">
                  <button type="submit" className="action-btn secondary block">退出</button>
                </form>
              ) : (
                <Link href="/login" className="action-btn secondary block">登录</Link>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
