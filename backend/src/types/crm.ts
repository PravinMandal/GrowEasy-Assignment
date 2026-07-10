export const CRM_STATUS_VALUES = [
  "GOOD_LEAD_FOLLOW_UP",
  "DID_NOT_CONNECT",
  "BAD_LEAD",
  "SALE_DONE",
] as const;

export const DATA_SOURCE_VALUES = [
  "leads_on_demand",
  "meridian_tower",
  "eden_park",
  "varah_swamy",
  "sarjapur_plots",
] as const;

export type CrmStatus = (typeof CRM_STATUS_VALUES)[number];
export type DataSource = (typeof DATA_SOURCE_VALUES)[number];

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

export interface SourceRow {
  rowIndex: number;
  data: Record<string, string>;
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
}

export interface ImportResult {
  success: true;
  records: CrmRecord[];
  skipped: SkippedRecord[];
  summary: ImportSummary;
  fieldMappingHints?: Record<string, string | null>;
}

export interface ApiErrorBody {
  success: false;
  error: string;
  details?: unknown;
}
