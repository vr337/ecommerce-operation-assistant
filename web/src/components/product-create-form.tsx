import { Sparkles } from "lucide-react";
import type { Store } from "@/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const platforms = [
  { label: "抖音电商", value: "douyin" },
  { label: "淘宝", value: "taobao" },
  { label: "天猫", value: "tmall" },
  { label: "拼多多", value: "pinduoduo" },
  { label: "京东", value: "jd" },
  { label: "TikTok Shop", value: "tiktok_shop" },
  { label: "Amazon", value: "amazon" },
  { label: "其他", value: "other" },
] as const;

type ProductCreateFormProps = {
  stores?: Store[];
};

/** 渲染 ProductCreateForm 组件，集中展示商品创建表单所需的数据、状态和操作入口。 */
export function ProductCreateForm({ stores = [] }: ProductCreateFormProps) {
  return (
    <form action="/products/create" method="post" className="space-y-5">
      <label className="block">
        <span className="text-sm font-medium">商品名称</span>
        <Input
          name="name"
          required
          className="mt-2"
          placeholder="例如：低糖燕麦饼干"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">所属店铺</span>
          <select
            name="store_id"
            className="mt-2 flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/45"
          >
            <option value="">暂不绑定</option>
            {stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">平台</span>
          <select
            name="platform"
            defaultValue="douyin"
            className="mt-2 flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/45"
          >
            {platforms.map((platform) => (
              <option key={platform.value} value={platform.value}>
                {platform.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">类目</span>
          <Input
            name="category"
            className="mt-2"
            placeholder="食品 / 家居 / 美妆"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">售价</span>
          <Input
            name="price"
            className="mt-2"
            placeholder="29.90"
            inputMode="decimal"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium">目标人群</span>
          <Input
            name="target_audience"
            className="mt-2"
            placeholder="年轻上班族"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium">核心卖点</span>
        <Textarea
          name="selling_points"
          className="mt-2 min-h-24 resize-y"
          placeholder="用逗号或换行分隔，例如：低糖、饱腹、独立包装"
        />
      </label>

      <Button type="submit" className="w-full">
        <Sparkles className="size-4" aria-hidden="true" />
        创建商品
      </Button>
    </form>
  );
}
