"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const CRM_FIELD_LABELS: Record<string, string> = {
  created_at: "Created At",
  name: "Name",
  email: "Email",
  country_code: "Country Code",
  mobile_without_country_code: "Mobile",
  company: "Company",
  city: "City",
  state: "State",
  country: "Country",
  lead_owner: "Lead Owner",
  crm_status: "CRM Status",
  crm_note: "CRM Note",
  data_source: "Data Source",
  possession_time: "Possession",
  description: "Description",
};

interface FieldMappingPanelProps {
  hints: Record<string, string | null>;
}

export function FieldMappingPanel({ hints }: FieldMappingPanelProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "mapped" | "unmapped">("all");

  const rows = useMemo(() => {
    return Object.entries(hints)
      .map(([source, target]) => ({
        source,
        target,
        label: target ? CRM_FIELD_LABELS[target] || target : null,
        mapped: Boolean(target),
      }))
      .sort((a, b) => {
        if (a.mapped !== b.mapped) return a.mapped ? -1 : 1;
        return a.source.localeCompare(b.source);
      });
  }, [hints]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "mapped" && !row.mapped) return false;
      if (filter === "unmapped" && row.mapped) return false;
      if (!q) return true;
      return (
        row.source.toLowerCase().includes(q) ||
        (row.target ?? "").toLowerCase().includes(q) ||
        (row.label ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  const mappedCount = rows.filter((r) => r.mapped).length;
  const unmappedCount = rows.length - mappedCount;

  if (!rows.length) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-ink-200 bg-white">
      <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">
              Source to CRM field mapping
            </h3>
            <p className="mt-1 text-sm text-ink-500">
              How each uploaded column was interpreted for GrowEasy CRM.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 font-medium text-brand-700">
              {mappedCount} mapped
            </span>
            <span className="rounded-full border border-ink-200 bg-ink-50 px-2.5 py-1 font-medium text-ink-600">
              {unmappedCount} unmapped
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search source or CRM field..."
              className="w-full rounded-lg border border-ink-200 bg-white py-2 pl-9 pr-3 text-sm text-ink-800 outline-none ring-brand-500 placeholder:text-ink-400 focus:ring-2"
            />
          </div>
          <div className="inline-flex rounded-lg border border-ink-200 bg-ink-50 p-1">
            {(
              [
                { id: "all", label: "All" },
                { id: "mapped", label: "Mapped" },
                { id: "unmapped", label: "Unmapped" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition",
                  filter === item.id
                    ? "bg-white text-ink-900 shadow-sm"
                    : "text-ink-500 hover:text-ink-800"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-h-[360px] overflow-auto">
        <table className="min-w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-ink-50">
            <tr>
              <th className="border-b border-ink-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                Source column
              </th>
              <th className="border-b border-ink-200 px-2 py-3 text-xs font-semibold uppercase tracking-wide text-ink-400">
                
              </th>
              <th className="border-b border-ink-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                CRM field
              </th>
              <th className="border-b border-ink-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-500">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-sm text-ink-500"
                >
                  No columns match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.source}
                  className="border-b border-ink-100 odd:bg-white even:bg-ink-50/40"
                >
                  <td className="max-w-[240px] truncate px-4 py-3 font-medium text-ink-800" title={row.source}>
                    {row.source}
                  </td>
                  <td className="px-2 py-3 text-ink-300">
                    <ArrowRight className="h-4 w-4" />
                  </td>
                  <td className="px-4 py-3">
                    {row.mapped ? (
                      <div>
                        <p className="font-medium text-ink-900">{row.label}</p>
                        <p className="text-xs text-ink-400">{row.target}</p>
                      </div>
                    ) : (
                      <p className="text-ink-400">Kept as context / notes</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2 py-0.5 text-xs font-medium",
                        row.mapped
                          ? "border-brand-200 bg-brand-50 text-brand-700"
                          : "border-ink-200 bg-ink-50 text-ink-500"
                      )}
                    >
                      {row.mapped ? "Mapped" : "Unmapped"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}