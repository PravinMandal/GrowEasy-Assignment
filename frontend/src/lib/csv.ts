export function parseCsvClient(text: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const content = text.replace(/^\uFEFF/, "");
  const rows = parseCsvRows(content);

  if (!rows.length) {
    throw new Error("CSV file is empty");
  }

  const headers = rows[0].map((h) => h.trim());
  if (!headers.filter(Boolean).length) {
    throw new Error("CSV has no headers");
  }

  const dataRows = rows.slice(1).filter((cells) => cells.some((c) => c.trim() !== ""));

  const records = dataRows.map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header || `column_${index + 1}`] = cells[index] ?? "";
    });
    return record;
  });

  return {
    headers: headers.map((h, i) => h || `column_${i + 1}`),
    rows: records,
  };
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }

    if (char === "\r") {
      continue;
    }

    field += char;
  }

  // last field
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = value == null ? "" : String(value);
    if (/[",\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function statusBadgeClass(status: string | null): string {
  switch (status) {
    case "GOOD_LEAD_FOLLOW_UP":
      return "bg-brand-50 text-brand-700 border-brand-200";
    case "DID_NOT_CONNECT":
      return "bg-ink-100 text-ink-700 border-ink-200";
    case "BAD_LEAD":
      return "bg-red-50 text-red-700 border-red-200";
    case "SALE_DONE":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    default:
      return "bg-ink-50 text-ink-500 border-ink-200";
  }
}
