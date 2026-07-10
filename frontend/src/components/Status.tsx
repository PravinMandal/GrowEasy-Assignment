"use client";

import { AlertCircle, CheckCircle2, Loader2, SkipForward } from "lucide-react";
import { formatDuration } from "@/lib/csv";
import type { ImportSummary } from "@/types/crm";
import { cn } from "@/lib/utils";

export function SummaryCards({ summary }: { summary: ImportSummary }) {
  const cards = [
    {
      label: "Total rows",
      value: summary.totalRows,
      tone: "default" as const,
    },
    {
      label: "Imported",
      value: summary.totalImported,
      tone: "success" as const,
    },
    {
      label: "Skipped",
      value: summary.totalSkipped,
      tone: "warn" as const,
    },
    {
      label: "Processing",
      value: formatDuration(summary.processingMs),
      tone: "default" as const,
      isText: true,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-ink-200 bg-white p-4 shadow-card"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
            {card.label}
          </p>
          <p
            className={cn(
              "mt-2 text-2xl font-semibold tracking-tight",
              card.tone === "success" && "text-emerald-700",
              card.tone === "warn" && "text-ink-800",
              card.tone === "default" && "text-ink-900"
            )}
          >
            {card.isText ? card.value : Number(card.value).toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  );
}

export function ProcessingState({
  fileName,
  progressLabel,
}: {
  fileName: string;
  progressLabel: string;
}) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white px-6 py-16 text-center shadow-card">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <h3 className="text-lg font-semibold text-ink-900">Extracting CRM fields</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-500">
        AI is mapping columns from <span className="font-medium text-ink-700">{fileName}</span>{" "}
        into GrowEasy CRM format. Large files are processed in batches with automatic retries.
      </p>
      <div className="mx-auto mt-8 h-2 max-w-md overflow-hidden rounded-full bg-ink-100">
        <div className="h-full w-2/3 animate-pulse rounded-full bg-brand-600" />
      </div>
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-brand-700">
        {progressLabel}
      </p>
    </div>
  );
}

export function Alert({
  tone = "error",
  title,
  message,
  onRetry,
}: {
  tone?: "error" | "info" | "success";
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-brand-200 bg-brand-50 text-brand-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };

  const Icon =
    tone === "success" ? CheckCircle2 : tone === "info" ? SkipForward : AlertCircle;

  return (
    <div className={cn("rounded-xl border px-4 py-3", styles[tone])}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-sm opacity-90">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 ring-1 ring-ink-200 transition hover:bg-ink-50"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
