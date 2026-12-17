"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type { CreativePlan } from "@/types";

type PlanStatus = CreativePlan["status"];
type CreativePlanStatusActionsProps = {
  canEdit?: boolean;
  plan: CreativePlan;
  productId: number;
  tab: "main-images" | "video";
};

export function CreativePlanStatusActions({ canEdit = true, plan, productId, tab }: CreativePlanStatusActionsProps) {
  const router = useRouter();
  const [status, setStatus] = useState<PlanStatus>(plan.status);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function updateStatus(nextStatus: PlanStatus) {
    if (pending) return;
    const previous = status;
    setPending(true);
    setError("");
    setStatus(nextStatus);
    try {
      const response = await fetch(`/products/${productId}/creative-plans/${plan.id}/status/update`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ status: nextStatus, tab }),
      });
      if (!response.ok) throw new Error("更新失败");
      router.refresh();
    } catch {
      setStatus(previous);
      setError("状态更新失败");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`ui-panel px-2 py-1 text-xs ${statusClassName(status)}`}>{statusLabel(status)}</span>
      {!canEdit ? null : (
        <div className="flex flex-wrap gap-1">
          {status !== "selected" ? (
            <button type="button" disabled={pending} onClick={() => updateStatus("selected")} className="h-7 ui-panel bg-emerald-600 px-2.5 text-xs font-medium text-white transition hover:bg-emerald-700">选中</button>
          ) : null}
          {status !== "archived" ? (
            <button type="button" disabled={pending} onClick={() => updateStatus("archived")} className="h-7 ui-panel bg-slate-200 px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-300">归档</button>
          ) : null}
          {status !== "draft" ? (
            <button type="button" disabled={pending} onClick={() => updateStatus("draft")} className="h-7 ui-panel border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white">草稿</button>
          ) : null}
          {error ? <span className="text-xs text-rose-600">{error}</span> : null}
        </div>
      )}
    </div>
  );
}

function statusLabel(status: PlanStatus): string {
  const labels: Record<PlanStatus, string> = { draft: "草稿", selected: "已选中", archived: "已归档" };
  return labels[status];
}

function statusClassName(status: PlanStatus): string {
  const classes: Record<PlanStatus, string> = {
    draft: "bg-slate-100 text-slate-600",
    selected: "bg-emerald-50 text-emerald-800",
    archived: "bg-slate-200 text-slate-500",
  };
  return classes[status];
}
