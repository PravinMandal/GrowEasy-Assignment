export type CrmStatus =
  | "GOOD_LEAD_FOLLOW_UP"
  | "DID_NOT_CONNECT"
  | "BAD_LEAD"
  | "SALE_DONE";

export type DataSource =
  | "leads_on_demand"
  | "meridian_tower"
  | "eden_park"
  | "varah_swamy"
  | "sarjapur_plots";

export interface CrmRecord {
  created_at: string | null;
  name: string | null;
  email: string | null;
  country_code: string | null;
  mobile_without_country_code: string | null;
  company: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  lead_owner: string | null;
  crm_status: CrmStatus | null;
  crm_note: string | null;
  data_source: DataSource | null;
  possession_time: string | null;
  description: string | null;
}

export interface SkippedRecord {
  rowIndex: number;
  reason: string;
  original?: Record<string, string>;
}

export interface ImportSummary {
  totalRows: number;
  totalImported: number;
  totalSkipped: number;
  batchesProcessed: number;
  processingMs: number;
  usedFallback: boolean;
  fastPath?: boolean;
}

export interface AiDebugInfo {
  configured: boolean;
  baseUrl: string | null;
  model: string | null;
  mode: string | null;
  upstreamRequests: number;
  usedFallback: boolean;
  fastPath?: boolean;
  traces?: Array<{
    endpoint: string;
    model: string;
    ok: boolean;
    status?: number;
    ms: number;
    error?: string;
  }>;
}

export interface ImportResponse {
  success: true;
  records: CrmRecord[];
  skipped: SkippedRecord[];
  summary: ImportSummary;
  fieldMappingHints?: Record<string, string | null>;
  fileName?: string;
  fileSize?: number;
  ai?: AiDebugInfo;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

export type AppStep = "upload" | "preview" | "importing" | "results";

export const CRM_COLUMNS: Array<{ key: keyof CrmRecord; label: string }> = [
  { key: "created_at", label: "Created At" },
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "country_code", label: "Country Code" },
  { key: "mobile_without_country_code", label: "Mobile" },
  { key: "company", label: "Company" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
  { key: "lead_owner", label: "Lead Owner" },
  { key: "crm_status", label: "CRM Status" },
  { key: "crm_note", label: "CRM Note" },
  { key: "data_source", label: "Data Source" },
  { key: "possession_time", label: "Possession" },
  { key: "description", label: "Description" },
];
