"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** 在全页面 POST 导航期间保留轻量进度提示，避免提交后界面无反馈。 */
export function ActionProgressOverlay() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const key = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    function markBusy(button: HTMLButtonElement) {
      if (button.dataset.busyApplied === "true") return;

      button.dataset.busyApplied = "true";
      button.setAttribute("aria-busy", "true");
      button.setAttribute("aria-disabled", "true");

      const spinner = document.createElement("span");
      spinner.className = "ai-spinner";
      spinner.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = button.dataset.busyLabel || "处理中...";
      button.replaceChildren(spinner, label);

      const form = button.closest("form");
      form?.classList.add("is-submitting");
      form?.setAttribute("aria-busy", "true");
      document.documentElement.setAttribute("data-action-navigating", "true");
      window.setTimeout(() => {
        button.disabled = true;
      }, 0);
    }

    function findButton(target: EventTarget | null) {
      return target instanceof Element ? target.closest<HTMLButtonElement>("button[data-ai-action]") : null;
    }

    function handleClick(event: MouseEvent) {
      const button = findButton(event.target);
      if (button) markBusy(button);
    }

    function handleKeydown(event: KeyboardEvent) {
      if (event.key !== "Enter" && event.key !== " ") return;
      const button = findButton(event.target);
      if (button) markBusy(button);
    }

    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeydown, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeydown, true);
    };
  }, [key]);

  useEffect(() => () => document.documentElement.removeAttribute("data-action-navigating"), [key]);

  return (
    <div className="action-progress" role="status" aria-label="页面处理中">
      <span className="action-progress-bar" />
    </div>
  );
}
