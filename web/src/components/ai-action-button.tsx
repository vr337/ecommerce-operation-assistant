"use client";

import { type ComponentProps, type ReactNode } from "react";

type AiActionButtonProps = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode;
  busyLabel?: string;
  busy?: boolean;
};

export function AiActionButton({
  children,
  busyLabel = "处理中...",
  className = "action-btn primary",
  busy = false,
  onClick,
  ...props
}: AiActionButtonProps) {
  return (
    <span className="ai-action-wrap" data-ai-action-wrap>
      <button
        {...props}
        type="submit"
        className={className}
        data-ai-action="true"
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        disabled={busy || props.disabled || false}
      >
        {busy ? (
          <>
            <span className="ai-spinner" aria-hidden="true" />
            <span>{busyLabel}</span>
          </>
        ) : (
          children
        )}
      </button>
      <button
        type="button"
        className="ai-action-overlay"
        aria-label={typeof busyLabel === "string" ? busyLabel : "提交中"}
        disabled={busy}
        onClick={(event) => {
          if (busy) return;
          onClick?.(event);
          const overlay = event.currentTarget;
          const wrapper = overlay.parentElement;
          if (wrapper?.dataset.submitting === "true") return;
          const button = wrapper?.querySelector<HTMLButtonElement>("button[data-ai-action]");
          if (!button) return;
          wrapper?.setAttribute("data-submitting", "true");
          button.setAttribute("aria-busy", "true");
          button.setAttribute("aria-disabled", "true");
          button.replaceChildren(createSpinner(), createLabel(busyLabel));
          button.closest("form")?.classList.add("is-submitting");
          button.closest("form")?.setAttribute("aria-busy", "true");
          document.documentElement.setAttribute("data-action-navigating", "true");
          const form = button.closest("form");
          if (form?.checkValidity()) form.requestSubmit(button);
        }}
      />
    </span>
  );
}

function createSpinner() {
  const spinner = document.createElement("span");
  spinner.className = "ai-spinner";
  spinner.setAttribute("aria-hidden", "true");
  return spinner;
}

function createLabel(text: string) {
  const label = document.createElement("span");
  label.textContent = text;
  return label;
}
