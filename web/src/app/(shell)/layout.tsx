import { AppShell } from "@/components/app-shell";
import { getCurrentUser } from "@/lib/api";
import { getAuthToken } from "@/lib/session";

/** 工作台页面共享应用外壳；登录页保留在路由组之外，不渲染侧边导航。 */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const token = await getAuthToken();
  const currentUser = token ? await getCurrentUser(token) : null;
  return <AppShell userLabel={currentUser?.display_name}>{children}</AppShell>;
}
