import { Store as StoreIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

/** 渲染 StoreCreateForm 组件，集中展示店铺创建表单所需的数据、状态和操作入口。 */
export function StoreCreateForm() {
  return (
    <form action="/stores/create" method="post" className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium">店铺名称</span>
        <Input
          name="name"
          required
          className="mt-2"
          placeholder="例如：抖音旗舰店"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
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
          <span className="text-sm font-medium">负责人</span>
          <Input
            name="owner_name"
            className="mt-2"
            placeholder="运营负责人"
          />
        </label>
      </div>

      <Button type="submit" className="w-full">
        <StoreIcon className="size-4" aria-hidden="true" />
        创建店铺
      </Button>
    </form>
  );
}
