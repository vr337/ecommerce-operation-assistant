"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useRef } from "react";

type NoticeStackProps = {
  saveStatus?: string;
  userStatus?: string;
  testStatus?: string;
  testTarget?: string;
  testMessage?: string;
};

/** 渲染错误与成功提示组；失败时提供可聚焦的错误摘要，并链接到对应配置卡片。 */
export function NoticeStack({
  saveStatus,
  userStatus,
  testStatus,
  testTarget,
  testMessage,
}: NoticeStackProps) {
  const errorRef = useRef<HTMLDivElement>(null);
  const hasError = saveStatus === "error" || userStatus === "failed" || testStatus === "error";
  const messages: string[] = [];
  const targetLabel = testTarget === "image" ? "图片模型" : testTarget === "video" ? "视频模型" : "文本模型";

  // 服务端重定向后会重新渲染页面；失败时把键盘焦点移到错误摘要，便于连续按 Tab 定位问题字段。
  useEffect(() => {
    if (hasError) errorRef.current?.focus();
  }, [hasError, saveStatus, userStatus]);

  if (saveStatus === "ok") {
    messages.push("配置已保存，下一次模型调用会使用新配置。");
  }
  if (userStatus === "created") {
    messages.push("用户已创建。");
  }
  if (testStatus === "ok") {
    messages.push(`${targetLabel}测试通过。${testMessage ?? ""}`.trim());
  }

  return (
    <div className="flex flex-col gap-3">
      {hasError ? (
        <div
          ref={errorRef}
          role="alert"
          tabIndex={-1}
          className="ui-panel border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 focus:outline-none"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">配置操作未成功</p>
              <ul className="mt-2 space-y-1.5">
                {saveStatus === "error" ? (
                  <li>
                    <a href="#text_model" className="underline decoration-rose-300 underline-offset-2">
                      保存失败：请检查必填字段、URL 和正整数配置，非密钥内容已保留。
                    </a>
                  </li>
                ) : null}
                {userStatus === "failed" ? (
                  <li>
                    <a href="#user-management" className="underline decoration-rose-300 underline-offset-2">
                      用户创建失败：请检查邮箱是否重复。
                    </a>
                  </li>
                ) : null}
                {testStatus === "error" ? (
                  <li>
                    <a href="#model-settings-form" className="underline decoration-rose-300 underline-offset-2">
                      {targetLabel}测试失败：{testMessage ?? "请检查模型配置后重试。"}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {messages.length > 0 ? (
        <div className="flex items-start gap-3 ui-panel border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{messages.join(" ")}</span>
        </div>
      ) : null}
    </div>
  );
}

