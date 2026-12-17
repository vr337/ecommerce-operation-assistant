"use client";

import { useState } from "react";

import type { ModelProviderTemplate } from "@/types";

type Props = {
  target: "image" | "video";
  initialProvider: string;
  templates: ModelProviderTemplate[];
  draft: Record<string, string>;
};

const fieldClass =
  "mt-2 h-11 w-full ui-panel border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

const numberFields = new Set(["duration", "poll_interval_seconds", "poll_max_attempts"]);

/** Provider 与字段由后端模板驱动；切换时立即载入对应 provider 的生效配置。 */
export default function ProviderFields({ target, initialProvider, templates, draft }: Props) {
  const [provider, setProvider] = useState(initialProvider);
  const template = templates.find((item) => item.value === provider) ?? templates[0];

  return (
    <div className="animate-content-enter space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Provider</span>
        <select
          id={`${target}_provider`}
          name={`${target}_provider`}
          value={provider}
          onChange={(event) => setProvider(event.target.value)}
          className={fieldClass}
        >
          {templates.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}（{item.value}）
            </option>
          ))}
        </select>
      </label>
      {(template?.fields ?? [])
        .filter((field) => field.name !== "provider" && field.name !== "api_key")
        .map((field) => {
          const name = `${target}_${field.name}`;
          const value = Object.hasOwn(draft, name)
            ? draft[name]
            : field.value === null || field.value === undefined
              ? ""
              : String(field.value);
          return (
            <label key={field.name} className="block">
              <span className="text-sm font-medium text-slate-700">{field.label}</span>
              <input
                id={name}
                name={name}
                type={numberFields.has(field.name) ? "number" : field.name === "base_url" ? "url" : "text"}
                min={numberFields.has(field.name) ? 1 : undefined}
                defaultValue={value}
                placeholder=""
                required={Boolean(value)}
                className={fieldClass}
              />
            </label>
          );
        })}
    </div>
  );
}
