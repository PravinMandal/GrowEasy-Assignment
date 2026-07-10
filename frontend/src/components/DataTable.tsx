"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { statusBadgeClass } from "@/lib/csv";

interface DataTableProps {
  headers: string[];
  rows: Record<string, unknown>[];
  maxHeightClass?: string;
  emptyMessage?: string;
  statusKey?: string;
}

export function DataTable({
  headers,
  rows,
  maxHeightClass = "max-h-[480px]",
  emptyMessage = "No rows to display",
  statusKey,
}: DataTableProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((row) =>
      headers.some((h) => String(row[h] ?? "").toLowerCase().includes(q))
    );
  }, [rows, headers, query]);

  if (!headers.length) {
    return (
      <div className="rounded-xl border border-ink-200 bg-white p-8 text-center text-sm text-ink-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-ink-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-ink-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-600">
          Showing{" "}
          <span className="font-semibold text-ink-900">
            {filtered.length.toLocaleString()}
          </span>{" "}
          of {rows.length.toLocaleString()} rows
        </p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search table..."
          className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-800 outline-none ring-brand-500 placeholder:text-ink-400 focus:ring-2 sm:w-64"
        />
      </div>

      <div className={cn("overflow-auto", maxHeightClass)}>
        <table className="min-w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-ink-50">
            <tr>
              <th className="sticky left-0 z-20 border-b border-ink-200 bg-ink-50 px-3 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                #
              </th>
              {headers.map((header) => (
                <th
                  key={header}
                  className="whitespace-nowrap border-b border-ink-200 px-3 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="px-4 py-10 text-center text-ink-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              filtered.map((row, index) => (
                <tr
                  key={index}
                  className="border-b border-ink-100 odd:bg-white even:bg-ink-50/40 hover:bg-brand-50/50"
                >
                  <td className="sticky left-0 z-[1] whitespace-nowrap border-r border-ink-100 bg-inherit px-3 py-2.5 text-xs text-ink-400">
                    {index + 1}
                  </td>
                  {headers.map((header) => {
                    const value = row[header];
                    const text = value == null || value === "" ? "-" : String(value);
                    const isStatus = statusKey === header && value;

                    return (
                      <td
                        key={header}
                        className="max-w-[240px] truncate whitespace-nowrap px-3 py-2.5 text-ink-700"
                        title={text}
                      >
                        {isStatus ? (
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-2 py-0.5 text-xs font-medium",
                              statusBadgeClass(String(value))
                            )}
                          >
                            {text}
                          </span>
                        ) : (
                          text
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
