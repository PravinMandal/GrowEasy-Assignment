import { parse } from "csv-parse/sync";
import type { SourceRow } from "../types/crm.js";

export interface ParsedCsv {
  headers: string[];
  rows: SourceRow[];
  totalRows: number;
}

export function parseCsvBuffer(buffer: Buffer): ParsedCsv {
  const text = buffer.toString("utf-8").replace(/^\uFEFF/, "");

  if (!text.trim()) {
    throw new Error("CSV file is empty");
  }

  let records: Record<string, string>[];
  try {
    records = parse(text, {
      columns: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      bom: true,
      relax_quotes: true,
    }) as Record<string, string>[];
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid CSV format";
    throw new Error(`Failed to parse CSV: ${message}`);
  }

  if (!records.length) {
    throw new Error("CSV contains no data rows");
  }

  const headers = Object.keys(records[0] ?? {});
  if (!headers.length) {
    throw new Error("CSV has no headers");
  }

  const rows: SourceRow[] = records.map((data, index) => {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) {
      normalized[key] = value == null ? "" : String(value);
    }
    return {
      rowIndex: index + 1, // 1-based data rows (excluding header)
      data: normalized,
    };
  });

  return {
    headers,
    rows,
    totalRows: rows.length,
  };
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  if (size <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
