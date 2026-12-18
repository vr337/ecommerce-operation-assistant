import {
  ArrowRight,
  Boxes,
  Building2,
  ClipboardList,
  Database,
  Download,
  FileText,
  ImageIcon,
  Megaphone,
  Package,
  Sparkles,
  Store as StoreIcon,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductCreateForm } from "@/components/product-create-form";
import { StoreCreateForm } from "@/components/store-create-form";
import { getCurrentUser, getProducts, getStores } from "@/lib/api";
import { getAuthToken } from "@/lib/session";
import type { Platform, Product, Store } from "@/types";

const platformLabels: Record<Platform, string> = {
  douyin: "抖音",
  taobao: "淘宝",
  tmall: "天猫",
  pinduoduo: "拼多多",
  jd: "京东",
  tiktok_shop: "TikTok",
  amazon: "Amazon",
  other: "其他",
};

const platformFilters: Array<{ value: "all" | Platform; label: string }> = [
  { value: "all", label: "全部" },
  { value: "douyin", label: "抖音" },
  { value: "taobao", label: "淘宝" },
  { value: "tmall", label: "天猫" },
  { value: "pinduoduo", label: "拼多多" },
  { value: "jd", label: "京东" },
];

const workflow = [
  { title: "建店建档", icon: Building2, href: "/" },
  { title: "导入数据", icon: ClipboardList, href: "/imports" },
  { title: "补商品信息", icon: ImageIcon, href: "/?workflow=product" },
  { title: "投放建议", icon: Megaphone, href: "/?workflow=ads" },
  { title: "周期复盘", icon: FileText, href: "/?workflow=review" },
];

type HomeProps = {
  searchParams?: Promise<{ platform?: string; store?: string; demo?: string }>;
};

/** 渲染首页页面；在服务端加载业务数据，并把交互交给对应表单或客户端组件。 */
export default async function Home({ searchParams }: HomeProps) {
  const query = searchParams ? await searchParams : {};
  const selectedPlatform = parsePlatform(query.platform);
  const selectedStoreId = parseStoreId(query.store);
  const returnPath = buildHomePath(selectedPlatform, selectedStoreId);
  const [products, stores, token] = await Promise.all([getProducts(), getStores(), getAuthToken()]);
  const currentUser = token ? await getCurrentUser(token) : null;
  const canEdit = Boolean(currentUser?.permissions.can_edit);

  const storeById = new Map(stores.map((store) => [store.id, store]));
  const productsByStore = countProductsByStore(products);
  const activeStores = stores.filter((store) => store.status === "active").length;
  const platformCount = new Set([
    ...stores.map((store) => store.platform),
    ...products.map((product) => product.platform),
  ]).size;
  const unboundProducts = products.filter((product) => product.store_id === null).length;
  const workflowItems = buildHomeWorkflow(products, stores, unboundProducts, returnPath);
  const productWorkflow = workflowItems.get("补商品信息");
  const nextProductHref = productWorkflow?.href ?? "/";
  const filteredProducts = products.filter((product) => {
    if (selectedPlatform !== "all" && product.platform !== selectedPlatform) return false;
    if (selectedStoreId !== null && product.store_id !== selectedStoreId) return false;
    return true;
  });

  return (
    <main className="min-h-screen text-foreground">
      <div className="page-shell stagger-in">
        <header className="page-header">
          <div className="page-header-copy">
            <p className="page-eyebrow">Operations Workspace</p>
            <h1 className="page-title">多平台店铺运营工作台</h1>
            <p className="page-subtitle">
              从商品档案、经营数据到素材生成与投放复盘，在一个工作区完成单品运营闭环。
            </p>
          </div>
          <div className="metric-grid">
            <MetricCard label="店铺" value={stores.length} />
            <MetricCard label="活跃" value={activeStores} />
            <MetricCard label="商品" value={products.length} />
            <MetricCard label="平台" value={platformCount} />
          </div>
        </header>

        <section className="focus-row" aria-label="当前焦点">
          <Link href={nextProductHref} className="focus-item is-primary">
            <span className="focus-icon"><ImageIcon aria-hidden="true" /></span>
            <span className="focus-copy">
              <span className="focus-value">下一步 · 完善商品资料</span>
              <span className="focus-hint">{productWorkflow?.hint ?? "进入单品运营闭环"}</span>
            </span>
          </Link>
          <Link href="/agent" className="focus-item">
            <span className="focus-icon"><Sparkles aria-hidden="true" /></span>
            <span className="focus-copy">
              <span className="focus-value">智能协作 · 生成运营方案</span>
              <span className="focus-hint">受控任务与人工审批</span>
            </span>
          </Link>
          <Link href="/imports" className="focus-item">
            <span className="focus-icon"><ClipboardList aria-hidden="true" /></span>
            <span className="focus-copy">
              <span className="focus-value">批量录入 · 导入经营数据</span>
              <span className="focus-hint">商品、SKU、绩效 CSV 模板</span>
            </span>
          </Link>
        </section>

        {query.demo === "created" ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            演示数据已准备好。
          </div>
        ) : null}
        {query.demo === "failed" ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            演示数据创建失败，请确认编辑权限。
          </div>
        ) : null}

        <div className="workspace-grid">
          <div className="workspace-primary">
            {canEdit ? (
              <details className="create-drawer">
                <summary>
                  <span>新建店铺 / 商品</span>
                  <Badge variant="secondary">按需展开</Badge>
                </summary>
                <div className="create-drawer-body">
                  <div>
                    <h2>新建店铺</h2>
                    <StoreCreateForm />
                  </div>
                  <div>
                    <h2>新建单品</h2>
                    <ProductCreateForm stores={stores} />
                  </div>
                </div>
              </details>
            ) : null}

            <Card className="section-card p-0">
              <div className="section-head p-3">
                <div>
                  <h2 className="section-title">店铺视图</h2>
                  <p className="section-description">按平台归拢店铺与商品，快速定位下一个操作对象。</p>
                </div>
                <div className="filter-row" aria-label="平台筛选">
                  {platformFilters.map((platform) => (
                    <Link
                      key={platform.value}
                      href={platform.value === "all" ? "/" : `/?platform=${platform.value}`}
                      className={`filter-chip ${
                        selectedPlatform === platform.value ? "is-active" : ""
                      }`}
                      aria-current={selectedPlatform === platform.value ? "page" : undefined}
                    >
                      {platform.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="store-grid px-3 pb-3">
                {stores.length === 0 ? (
                  <div className="col-span-full rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                    还没有店铺，先在{canEdit ? "左侧" : "工作台"}创建一个平台店铺。
                  </div>
                ) : (
                  stores.map((store) => (
                    <StoreSummaryCard
                      key={store.id}
                      store={store}
                      productCount={productsByStore.get(store.id) ?? 0}
                      selected={store.id === selectedStoreId}
                    />
                  ))
                )}
                {unboundProducts > 0 ? (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-4">
                    <div className="flex items-center gap-3">
                      <Package className="size-5 text-amber-700" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-slate-950">未绑定店铺商品</p>
                        <p className="mt-1 text-xs text-amber-800">{unboundProducts} 个商品需要补店铺归属</p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>

            <Card id="product-pool" className="section-card scroll-mt-24 p-0">
              <div className="section-head p-3">
                <div>
                  <h2 className="section-title">商品池</h2>
                  <p className="section-description">围绕每个商品补竞品、出素材、做投放实验和复盘。</p>
                </div>
                <Badge variant="secondary" className="gap-1">
                  <Boxes className="size-3" aria-hidden="true" />
                  {filteredProducts.length} / {products.length}
                </Badge>
              </div>

              <div className="data-table mx-3 mb-3">
                <div className="data-table-head" aria-hidden="true">
                  <span>商品</span>
                  <span>店铺</span>
                  <span>平台</span>
                  <span>售价</span>
                  <span>卖点</span>
                  <span>操作</span>
                </div>
                {filteredProducts.length === 0 ? (
                  <div className="px-4 py-12 text-center text-sm text-muted-foreground">
                    当前筛选下没有商品，可以新建商品或切换平台。
                  </div>
                ) : (
                  filteredProducts.map((product) => (
                    <ProductRow
                      key={product.id}
                      product={product}
                      store={product.store_id ? storeById.get(product.store_id) : null}
                      returnTo={returnPath}
                    />
                  ))
                )}
              </div>
            </Card>

            <section aria-label="运营工作流">
              <div className="mb-2">
                <h2 className="section-title">运营工作流</h2>
                <p className="section-description">按当前数据状态，直接跳到下一步。</p>
              </div>
              <div className="tile-grid">
                {workflow.map((item) => {
                  const Icon = item.icon;
                  const workflowItem = workflowItems.get(item.title);
                  return (
                    <Link key={item.title} href={workflowItem?.href ?? item.href} className="tile-link">
                      <div className="flex items-start justify-between">
                        <span className="tile-icon"><Icon className="size-4" aria-hidden="true" /></span>
                        <Badge variant="ghost">{workflowItem?.count ?? 0}</Badge>
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold">{item.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {workflowItem?.hint ?? "查看下一步"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className="workspace-insights" aria-label="运营摘要">
            <Card className="section-card p-3">
              <h2 className="section-title">运营摘要</h2>
              <div className="insight-list">
                <div className="insight-row"><span>活跃店铺</span><strong>{activeStores}</strong></div>
                <div className="insight-row"><span>商品总数</span><strong>{products.length}</strong></div>
                <div className="insight-row"><span>待补卖点</span><strong>{productWorkflow?.count ?? 0}</strong></div>
                <div className="insight-row"><span>未绑定店铺</span><strong>{unboundProducts}</strong></div>
              </div>
            </Card>
            <Card className="section-card p-3">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                <h2 className="section-title">快速开始</h2>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                用演示数据跑通完整链路，或下载模板批量导入经营数据。
              </p>
              {!canEdit ? (
                <p className="mt-2 text-xs font-medium text-amber-700">当前账号为只读权限。</p>
              ) : null}
              <div className="mt-3 flex flex-col gap-2">
                {canEdit ? (
                  <form action="/workspace/demo-data" method="post">
                    <Button type="submit" size="sm" className="w-full">
                      <Database aria-hidden="true" />生成演示数据
                    </Button>
                  </form>
                ) : null}
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link href="/workspace/templates/performance-records">
                    <Download aria-hidden="true" />下载导入模板
                  </Link>
                </Button>
                {canEdit ? (
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href="/imports"><Package aria-hidden="true" />导入中心</Link>
                  </Button>
                ) : null}
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}

/** 构建首页工作流，从现有业务数据推导稳定的页面展示模型。 */
function buildHomeWorkflow(
  products: Product[],
  stores: Store[],
  unboundProducts: number,
  returnTo: string,
): Map<string, { count: number; hint: string; href: string }> {
  const missingSellingPoints = products.filter((product) => product.selling_points.length === 0).length;
  const missingPlatformIds = products.filter((product) => !product.external_product_id).length;
  const productsReadyForOps = products.filter(
    (product) => product.store_id !== null && product.selling_points.length > 0,
  ).length;

  return new Map([
    ["建店建档", { count: stores.length + products.length, hint: unboundProducts > 0 ? `${unboundProducts} 个商品待绑定店铺` : "店铺和商品入口", href: "/" }],
    ["导入数据", { count: missingPlatformIds, hint: missingPlatformIds > 0 ? `${missingPlatformIds} 个商品待补平台 ID` : "导入商品/SKU/经营数据", href: "/imports" }],
    ["补商品信息", { count: missingSellingPoints, hint: missingSellingPoints > 0 ? `${missingSellingPoints} 个商品待补卖点` : "进入单品运营闭环", href: firstProductHref(products, "overview", returnTo) }],
    ["投放建议", { count: productsReadyForOps, hint: productsReadyForOps > 0 ? "从素材和链接生成投放建议" : "先补商品基础信息", href: firstProductHref(products, "ads", returnTo) }],
    ["周期复盘", { count: products.length, hint: products.length > 0 ? "回填经营数据后生成复盘" : "先创建商品", href: firstProductHref(products, "review", returnTo) }],
  ]);
}

function firstProductHref(products: Product[], tab: string, returnTo: string): string {
  if (!products[0]) return returnTo;
  const params = new URLSearchParams({ tab });
  if (returnTo !== "/") params.set("returnTo", returnTo);
  return `/products/${products[0].id}?${params.toString()}`;
}

function buildHomePath(platform: "all" | Platform, storeId: number | null): string {
  const params = new URLSearchParams();
  if (platform !== "all") params.set("platform", platform);
  if (storeId !== null) params.set("store", String(storeId));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

function MetricCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="metric-card">
      <p className="metric-card-label">{label}</p>
      <p className="metric-card-value">{value}</p>
    </div>
  );
}

function StoreSummaryCard({
  store,
  productCount,
  selected,
}: {
  store: Store;
  productCount: number;
  selected: boolean;
}) {
  return (
    <div className={`store-card ${selected ? "is-selected" : ""}`}>
      <div className="flex min-w-0 items-start gap-3">
        <span className="tile-icon shrink-0">
          <StoreIcon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-semibold">{store.name}</p>
            <Badge variant={store.status === "active" ? "success" : "outline"}>
              {store.status === "active" ? "启用" : store.status === "paused" ? "暂停" : "关闭"}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{platformLabels[store.platform]}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3 text-xs">
        <span className="text-muted-foreground">商品 {productCount}</span>
        <span className="truncate text-muted-foreground">负责人 {store.owner_name ?? "-"}</span>
      </div>
      <div className="mt-3 flex gap-2">
        <Button asChild variant="outline" size="sm" className="flex-1">
          <Link href={`/?store=${store.id}`}>筛选商品</Link>
        </Button>
        <Button asChild size="sm" className="flex-1">
          <Link href={`/stores/${store.id}`}>店铺详情</Link>
        </Button>
      </div>
    </div>
  );
}

function ProductRow({
  product,
  store,
  returnTo,
}: {
  product: Product;
  store: Store | null | undefined;
  returnTo: string;
}) {
  return (
    <div className="data-table-row">
      <div className="min-w-0">
        <p className="truncate font-medium">{product.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{product.category ?? "未分类"}</p>
      </div>
      <span data-label="店铺" className="truncate text-muted-foreground">{store?.name ?? "未绑定"}</span>
      <span data-label="平台" className="text-muted-foreground">{platformLabels[product.platform]}</span>
      <span data-label="售价" className="font-medium">{product.price ? `¥${product.price}` : "-"}</span>
      <div data-label="卖点" className="flex min-w-0 flex-wrap gap-1">
        {product.selling_points.slice(0, 2).map((point) => (
          <Badge key={point} variant="success">{point}</Badge>
        ))}
      </div>
      <Button asChild variant="outline" size="sm" className="justify-self-end">
        <Link href={withReturnTo(`/products/${product.id}`, returnTo)}>
          进入
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

function withReturnTo(href: string, returnTo: string): string {
  if (!returnTo.startsWith("/") || returnTo.startsWith("//")) return href;
  return `${href}?returnTo=${encodeURIComponent(returnTo)}`;
}

function countProductsByStore(products: Product[]): Map<number, number> {
  return products.reduce((counts, product) => {
    if (product.store_id !== null) {
      counts.set(product.store_id, (counts.get(product.store_id) ?? 0) + 1);
    }
    return counts;
  }, new Map<number, number>());
}

function parsePlatform(value: string | undefined): "all" | Platform {
  if (!value || value === "all") return "all";
  return Object.hasOwn(platformLabels, value) ? (value as Platform) : "all";
}

function parseStoreId(value: string | undefined): number | null {
  if (!value) return null;
  const storeId = Number(value);
  return Number.isInteger(storeId) && storeId > 0 ? storeId : null;
}
