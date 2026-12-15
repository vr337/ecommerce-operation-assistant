"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useRef } from "react";

type NoticeStackProps = {
  saveStatus?: string;
  testStatus?: string;
  testTarget?: string;
  testMessage?: string;
  userStatus?: string;
};

/** 渲染错误与成功提示组；失败时提供可聚焦的错误摘要，并链接到对应配置卡片。 */
export function NoticeStack({
  saveStatus,
  testStatus,
  testTarget,
  testMessage,
  userStatus,
}: NoticeStackProps) {
  const errorRef = useRef<HTMLDivElement>(null);
  const hasError = saveStatus === "error" || testStatus === "error" || userStatus === "failed";
  const messages: string[] = [];

  // 服务端重定向后会重新渲染页面；失败时把键盘焦点移到错误摘要，便于连续按 Tab 定位问题字段。
  useEffect(() => {
    if (hasError) errorRef.current?.focus();
  }, [hasError, saveStatus, testStatus, userStatus]);

  if (saveStatus === "ok") {
    messages.push("配置已保存，下一次模型调用会使用新配置。");
  }
  if (testStatus) {
    const passed = testStatus === "ok";
    messages.push(
      `${testTargetLabel(testTarget)}测试${passed ? "通过" : "失败"}：${
        testMessage || (passed ? "连通性正常" : "未返回错误详情")
      }`,
    );
  }
  if (userStatus === "created") {
    messages.push("用户已创建。");
  }

  return (
    <div className="flex flex-col gap-3">
      {hasError ? (
        <div
          ref={errorRef}
          role="alert"
          tabIndex={-1}
          className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 focus:outline-none"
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
                {testStatus === "error" ? (
                  <li>
                    <a
                      href={`#${testTargetField(testTarget)}_model`}
                      className="underline decoration-rose-300 underline-offset-2"
                    >
                      {testTargetLabel(testTarget)}测试失败：{testMessage || "未返回错误详情"}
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
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {messages.length > 0 ? (
        <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{messages.join(" ")}</span>
        </div>
      ) : null}
    </div>
  );
}

/** 把testtarget状态映射为中文显示文本，保持页面口径一致。 */
function testTargetLabel(target: string | undefined) {
  if (target === "image") return "图片模型";
  if (target === "video") return "视频模型";
  return "文本模型";
}

/** 把testtarget映射为配置卡片锚点。 */
function testTargetField(target: string | undefined) {
  if (target === "image") return "image";
  if (target === "video") return "video";
  return "text";
}
