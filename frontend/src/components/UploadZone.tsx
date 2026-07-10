"use client";

import { useCallback, useRef, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/csv";

interface UploadZoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
}

export function UploadZone({ onFile, disabled }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndEmit = useCallback(
    (file: File | undefined | null) => {
      setError(null);
      if (!file) return;

      const isCsv =
        file.name.toLowerCase().endsWith(".csv") ||
        file.type === "text/csv" ||
        file.type === "application/vnd.ms-excel";

      if (!isCsv) {
        setError("Please upload a valid .csv file.");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        setError("File is too large. Maximum size is 5MB.");
        return;
      }

      onFile(file);
    },
    [onFile]
  );

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragEnter={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled) return;
          validateAndEmit(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 text-center transition",
          dragging
            ? "border-brand-600 bg-brand-50"
            : "border-ink-300 bg-white hover:border-brand-500 hover:bg-brand-50/40",
          disabled && "pointer-events-none opacity-60"
        )}
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white">
          <Upload className="h-6 w-6" />
        </div>
        <p className="text-base font-semibold text-ink-900">
          Drag & drop your CSV here
        </p>
        <p className="mt-1 max-w-md text-sm text-ink-500">
          Works with Facebook Lead Ads, Google Ads, real-estate CRM exports,
          sales reports, and messy spreadsheets.
        </p>
        <button
          type="button"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Choose CSV file
        </button>
        <p className="mt-3 text-xs text-ink-400">CSV only, max 5MB</p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          disabled={disabled}
          onChange={(e) => validateAndEmit(e.target.files?.[0])}
        />
      </div>
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}

export function FileMeta({
  name,
  size,
  rows,
  columns,
}: {
  name: string;
  size: number;
  rows: number;
  columns: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <FileSpreadsheet className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink-900">{name}</p>
        <p className="text-ink-500">
          {formatBytes(size)} - {rows.toLocaleString()} rows - {columns} columns
        </p>
      </div>
    </div>
  );
}
