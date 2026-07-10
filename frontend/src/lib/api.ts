import type { ApiErrorResponse, ImportResponse } from "@/types/crm";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export function getApiBaseUrl(): string {
  return API_URL.replace(/\/$/, "");
}

export async function importCsv(file: File): Promise<ImportResponse> {
  const form = new FormData();
  form.append("file", file);

  const response = await fetch(`${getApiBaseUrl()}/api/import`, {
    method: "POST",
    body: form,
  });

  const data = (await response.json()) as ImportResponse | ApiErrorResponse;

  if (!response.ok || !data.success) {
    const message =
      !data.success && "error" in data
        ? data.error
        : `Import failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/health`, {
      method: "GET",
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}
