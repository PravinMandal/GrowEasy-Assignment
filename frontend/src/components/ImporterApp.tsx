"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Download,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { UploadZone, FileMeta } from "@/components/UploadZone";
import { DataTable } from "@/components/DataTable";
import { Alert, ProcessingState, SummaryCards } from "@/components/Status";
import { FieldMappingPanel } from "@/components/FieldMappingPanel";
import { StepIndicator } from "@/components/Layout";
import { parseCsvClient, downloadCsv, downloadJson } from "@/lib/csv";
import { importCsv } from "@/lib/api";
import type { AppStep, ImportResponse } from "@/types/crm";
import { CRM_COLUMNS } from "@/types/crm";

export function ImporterApp() {
  const [step, setStep] = useState<AppStep>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, string>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [resultTab, setResultTab] = useState<"imported" | "skipped">("imported");
  const [elapsedMs, setElapsedMs] = useState(0);

  const handleFile = async (selected: File) => {
    setError(null);
    try {
      const text = await selected.text();
      const parsed = parseCsvClient(text);
      setFile(selected);
      setHeaders(parsed.headers);
      setPreviewRows(parsed.rows);
      setResult(null);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse CSV");
      setStep("upload");
    }
  };

  const reset = () => {
    setStep("upload");
    setFile(null);
    setHeaders([]);
    setPreviewRows([]);
    setError(null);
    setResult(null);
    setResultTab("imported");
  };

  const confirmImport = async () => {
    if (!file) return;
    setError(null);
    setStep("importing");

    try {
      const data = await importCsv(file);
      setResult(data);
      setStep("results");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
      setStep("preview");
    }
  };

  const importedRows = useMemo(() => {
    if (!result) return [] as Record<string, unknown>[];
    return result.records.map((record) => {
      const row: Record<string, unknown> = {};
      for (const col of CRM_COLUMNS) {
        row[col.label] = record[col.key];
      }
      return row;
    });
  }, [result]);

  const skippedRows = useMemo(() => {
    if (!result) return [] as Record<string, unknown>[];
    return result.skipped.map((item) => ({
      "Row #": item.rowIndex,
      Reason: item.reason,
      ...(item.original ?? {}),
    }));
  }, [result]);

  const importedHeaders = CRM_COLUMNS.map((c) => c.label);
  const skippedHeaders = useMemo(() => {
    if (!skippedRows.length) return ["Row #", "Reason"];
    return Object.keys(skippedRows[0]);
  }, [skippedRows]);

  useEffect(() => {
    if (step !== "importing") return;
    setElapsedMs(0);
    const started = Date.now();
    const id = window.setInterval(() => setElapsedMs(Date.now() - started), 200);
    return () => window.clearInterval(id);
  }, [step]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card sm:p-8">
        <div className="max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" />
            AI-powered field mapping
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl">
            Import any CSV into GrowEasy CRM
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-600">
            Upload lead exports with arbitrary column names. Preview the raw data,
            confirm import, and let the backend AI map every row into a clean CRM
            schema, with skip handling for incomplete contacts.
          </p>
        </div>

        <div className="mt-8">
          <StepIndicator current={step === "importing" ? "importing" : step} />
        </div>
      </section>

      {error && (
        <Alert
          tone="error"
          title="Something went wrong"
          message={error}
          onRetry={step === "preview" ? confirmImport : undefined}
        />
      )}

      {step === "upload" && (
        <section className="space-y-4">
          <UploadZone onFile={handleFile} />

          <div className="rounded-xl border border-ink-200 bg-white p-4">
            <p className="text-sm font-semibold text-ink-900">Try a sample dataset</p>
            <p className="mt-1 text-sm text-ink-500">
              Download a sample, then upload it here. Use the messy AI sample to force LLM extraction.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                {
                  href: "/samples/messy_unknown_headers.csv",
                  label: "Messy AI extract sample",
                  hint: "Unknown headers - forces AI",
                },
                { href: "/samples/groweasy_test_leads.csv", label: "GrowEasy test leads", hint: "Fast path" },
                { href: "/samples/facebook_leads.csv", label: "Facebook export", hint: "Fast path" },
                { href: "/samples/google_ads_export.csv", label: "Google Ads export", hint: "Fast path" },
                { href: "/samples/real_estate_crm.csv", label: "Real-estate CRM", hint: "Fast path" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  download
                  className="inline-flex flex-col rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50"
                >
                  <span className="text-xs font-medium text-ink-800">{item.label}</span>
                  {"hint" in item && item.hint ? (
                    <span className="mt-0.5 text-[11px] text-ink-500">{item.hint}</span>
                  ) : null}
                </a>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                title: "Any schema",
                body: "Facebook, Google Ads, agency exports, or hand-made sheets.",
              },
              {
                title: "Safe preview",
                body: "Inspect parsed rows before any AI processing begins.",
              },
              {
                title: "CRM-ready output",
                body: "Normalized statuses, phones, emails, notes, and sources.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-ink-200 bg-white p-4"
              >
                <p className="text-sm font-semibold text-ink-900">{item.title}</p>
                <p className="mt-1 text-sm text-ink-500">{item.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {step === "preview" && file && (
        <section className="space-y-4">
          <FileMeta
            name={file.name}
            size={file.size}
            rows={previewRows.length}
            columns={headers.length}
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink-900">CSV preview</h2>
              <p className="text-sm text-ink-500">
                No AI processing yet. Review the source data, then confirm import.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-700 transition hover:bg-ink-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Choose another file
              </button>
              <button
                type="button"
                onClick={confirmImport}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
              >
                <Check className="h-4 w-4" />
                Confirm import
              </button>
            </div>
          </div>

          <DataTable headers={headers} rows={previewRows} />
        </section>
      )}

      {step === "importing" && file && (
        <ProcessingState
          fileName={file.name}
          progressLabel={`Calling AI batches - ${(elapsedMs / 1000).toFixed(1)}s elapsed`}
        />
      )}

      {step === "results" && result && (
        <section className="space-y-5">
          <SummaryCards summary={result.summary} />

          {result.ai ? (
            <Alert
              tone={result.ai.fastPath ? "success" : result.ai.usedFallback ? "info" : "success"}
              title={
                result.ai.fastPath
                  ? `Fast mapping completed in ${result.summary.processingMs} ms`
                  : result.ai.usedFallback
                    ? "Heuristic fallback was used after AI attempts"
                    : `AI extraction completed - ${result.ai.upstreamRequests} upstream request${result.ai.upstreamRequests === 1 ? "" : "s"}`
              }
              message={
                result.ai.fastPath
                  ? "Column headers were confidently recognized, so local high-speed mapping was used (no LLM wait). AI is still used automatically for messy/unknown schemas."
                  : result.ai.usedFallback
                    ? `Upstream requests: ${result.ai.upstreamRequests}. Model: ${result.ai.model ?? "n/a"}. Base: ${result.ai.baseUrl ?? "n/a"}. The API fell back to heuristic mapping so the flow still completes.`
                    : `Model ${result.ai.model} via ${result.ai.baseUrl} (${result.ai.mode} mode). Successful responses: ${(result.ai.traces ?? []).filter((t) => t.ok).length}/${(result.ai.traces ?? []).length || 0}.`
              }
            />
          ) : result.summary.usedFallback ? (
            <Alert
              tone="info"
              title="Heuristic mapping was used"
              message="OPENAI_API_KEY is missing or the model call failed. The API fell back to deterministic column mapping so the flow still completes."
            />
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink-900">
                GrowEasy CRM records
              </h2>
              <p className="text-sm text-ink-500">
                Successfully mapped leads and skipped rows without email or mobile.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadJson(
                    `groweasy-import-${Date.now()}.json`,
                    result.records
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
              >
                <Download className="h-4 w-4" />
                JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `groweasy-import-${Date.now()}.csv`,
                    result.records as unknown as Record<string, unknown>[]
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
              >
                <Download className="h-4 w-4" />
                CSV
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-lg bg-ink-900 px-3 py-2 text-sm font-medium text-white hover:bg-ink-800"
              >
                <RefreshCw className="h-4 w-4" />
                New import
              </button>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-ink-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setResultTab("imported")}
              className={
                resultTab === "imported"
                  ? "rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-md px-3 py-1.5 text-sm font-medium text-ink-600 hover:bg-ink-50"
              }
            >
              Imported ({result.summary.totalImported})
            </button>
            <button
              type="button"
              onClick={() => setResultTab("skipped")}
              className={
                resultTab === "skipped"
                  ? "rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-md px-3 py-1.5 text-sm font-medium text-ink-600 hover:bg-ink-50"
              }
            >
              Skipped ({result.summary.totalSkipped})
            </button>
          </div>

          {resultTab === "imported" ? (
            <DataTable
              headers={importedHeaders}
              rows={importedRows}
              statusKey="CRM Status"
              emptyMessage="No records were imported"
            />
          ) : (
            <DataTable
              headers={skippedHeaders}
              rows={skippedRows}
              emptyMessage="No rows were skipped"
            />
          )}

          {result.fieldMappingHints && Object.keys(result.fieldMappingHints).length > 0 && (
            <FieldMappingPanel hints={result.fieldMappingHints} />
          )}
        </section>
      )}
    </div>
  );
}

