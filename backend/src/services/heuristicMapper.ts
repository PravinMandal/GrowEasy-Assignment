import {
  emptyCrmRecord,
  extractEmails,
  extractPhoneCandidates,
  isValidEmail,
  normalizeCreatedAt,
  normalizeCrmStatus,
  normalizeDataSource,
  normalizeWhitespace,
  splitCountryAndMobile,
  appendNote,
  sanitizeCrmRecord,
  hasContactInfo,
} from "../utils/normalize.js";
import type { CrmRecord, SourceRow } from "../types/crm.js";

type FieldKey = keyof CrmRecord;

const HEADER_ALIASES: Record<FieldKey, string[]> = {
  created_at: [
    "created_at",
    "created at",
    "createdon",
    "created on",
    "created time",
    "created_time",
    "create time",
    "date",
    "lead date",
    "timestamp",
    "submission date",
    "submitted at",
    "form date",
    "lead created",
  ],
  name: [
    "name",
    "full name",
    "fullname",
    "full_name",
    "contact name",
    "lead name",
    "customer name",
    "client name",
    "first name",
    "last name",
    "client",
  ],
  email: [
    "email",
    "email address",
    "e-mail",
    "primary email",
    "work email",
    "contact email",
  ],
  country_code: [
    "country_code",
    "country code",
    "dial code",
    "isd",
    "phone country code",
  ],
  mobile_without_country_code: [
    "mobile_without_country_code",
    "mobile",
    "phone",
    "phone number",
    "phone_number",
    "mobile number",
    "contact number",
    "whatsapp",
    "cell",
    "telephone",
  ],
  company: [
    "company",
    "company name",
    "company_name",
    "organization",
    "organisation",
    "org",
    "business",
    "account",
    "firm",
  ],
  city: ["city", "town", "location city"],
  state: ["state", "province", "region", "location state"],
  country: ["country", "nation"],
  lead_owner: [
    "lead_owner",
    "lead owner",
    "owner",
    "assigned to",
    "assigned agent",
    "agent",
    "sales owner",
    "owner email",
  ],
  crm_status: [
    "crm_status",
    "status",
    "lead status",
    "lead_status",
    "stage",
    "pipeline stage",
    "lead stage",
    "disposition",
  ],
  crm_note: [
    "crm_note",
    "note",
    "notes",
    "remarks",
    "comment",
    "comments",
    "follow up",
    "follow-up",
    "feedback",
  ],
  data_source: [
    "data_source",
    "source",
    "lead source",
    "channel",
    "campaign",
    "campaign source",
    "utm source",
    "platform",
    "ad name",
    "ad_name",
  ],
  possession_time: [
    "possession_time",
    "possession",
    "possession date",
    "possession timeline",
    "ready by",
  ],
  description: [
    "description",
    "details",
    "message",
    "requirement",
    "requirements",
    "interest",
    "project interest",
  ],
};

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function inferFieldMapping(headers: string[]): Record<string, FieldKey | null> {
  const mapping: Record<string, FieldKey | null> = {};
  const used = new Set<FieldKey>();

  for (const header of headers) {
    const normalized = normalizeHeader(header);
    let matched: FieldKey | null = null;
    let exact = false;

    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<
      [FieldKey, string[]]
    >) {
      if (used.has(field)) continue;
      if (aliases.includes(normalized)) {
        matched = field;
        exact = true;
        break;
      }
      if (aliases.some((alias) => normalized === alias || normalized.includes(alias))) {
        matched = field;
      }
    }

    // Avoid mapping generic "date" fragments already handled; keep first match
    if (matched) {
      used.add(matched);
      mapping[header] = matched;
    } else {
      mapping[header] = null;
    }

    void exact;
  }

  return mapping;
}

function getByMappedField(
  row: Record<string, string>,
  mapping: Record<string, FieldKey | null>,
  field: FieldKey
): string | null {
  for (const [header, mapped] of Object.entries(mapping)) {
    if (mapped === field) {
      return normalizeWhitespace(row[header]);
    }
  }
  return null;
}

function combineName(row: Record<string, string>): string | null {
  const entries = Object.entries(row);
  const first = entries.find(([k]) => /first\s*name/i.test(k))?.[1];
  const last = entries.find(([k]) => /last\s*name/i.test(k))?.[1];
  const full = [first, last].filter(Boolean).join(" ").trim();
  return full || null;
}

/**
 * Deterministic heuristic mapper used as:
 * 1) fallback when no OpenAI key
 * 2) safety net after AI extraction
 */
export function mapRowHeuristically(
  row: SourceRow,
  mapping: Record<string, FieldKey | null>
): CrmRecord {
  const data = row.data;
  const leftovers: string[] = [];

  let record = emptyCrmRecord();
  record.created_at = normalizeCreatedAt(getByMappedField(data, mapping, "created_at"));
  record.name = getByMappedField(data, mapping, "name") || combineName(data);
  record.email = getByMappedField(data, mapping, "email");
  record.country_code = getByMappedField(data, mapping, "country_code");
  record.mobile_without_country_code = getByMappedField(
    data,
    mapping,
    "mobile_without_country_code"
  );
  record.company = getByMappedField(data, mapping, "company");
  record.city = getByMappedField(data, mapping, "city");
  record.state = getByMappedField(data, mapping, "state");
  record.country = getByMappedField(data, mapping, "country");
  record.lead_owner = getByMappedField(data, mapping, "lead_owner");
  record.crm_status = normalizeCrmStatus(getByMappedField(data, mapping, "crm_status"));
  record.crm_note = getByMappedField(data, mapping, "crm_note");
  record.data_source = normalizeDataSource(getByMappedField(data, mapping, "data_source"));
  record.possession_time = getByMappedField(data, mapping, "possession_time");
  record.description = getByMappedField(data, mapping, "description");

  // Prefer phones from mapped mobile field first
  if (record.mobile_without_country_code) {
    const phonesFromField = extractPhoneCandidates(record.mobile_without_country_code);
    const primary = phonesFromField[0] || record.mobile_without_country_code;
    const split = splitCountryAndMobile(primary);
    record.mobile_without_country_code = split.mobile;
    if (!record.country_code) record.country_code = split.countryCode;
    if (phonesFromField.length > 1) {
      leftovers.push(`Additional phones: ${phonesFromField.slice(1).join(", ")}`);
    }
  }

  // Emails from mapped field (including multi-email cells)
  if (record.email) {
    const emails = extractEmails(record.email);
    if (emails.length) {
      record.email = emails[0];
      if (emails.length > 1) {
        leftovers.push(`Additional emails: ${emails.slice(1).join(", ")}`);
      }
    }
  }

  // Only recover missing contact fields from unmapped columns or contact-like headers.
  // Never steal lead_owner / agent emails into the lead email field.
  const contactScanText = Object.entries(data)
    .filter(([header]) => {
      const mapped = mapping[header];
      if (mapped === "email" || mapped === "mobile_without_country_code") return true;
      if (mapped === "lead_owner" || mapped === "created_at" || mapped === "crm_note") return false;
      if (mapped === "description" || mapped === "name" || mapped === "company") return false;
      if (mapped === "city" || mapped === "state" || mapped === "country") return false;
      if (mapped === "crm_status" || mapped === "data_source" || mapped === "possession_time") return false;
      // unmapped columns may still contain contact info
      return mapped === null;
    })
    .map(([, value]) => value)
    .join(" | ");

  if (!record.email) {
    const emails = extractEmails(contactScanText);
    if (emails.length) {
      record.email = emails[0];
      if (emails.length > 1) {
        leftovers.push(`Additional emails: ${emails.slice(1).join(", ")}`);
      }
    }
  }

  if (!record.mobile_without_country_code) {
    const phones = extractPhoneCandidates(contactScanText);
    if (phones.length) {
      const split = splitCountryAndMobile(phones[0]);
      record.mobile_without_country_code = split.mobile;
      if (!record.country_code) record.country_code = split.countryCode;
      if (phones.length > 1) {
        leftovers.push(`Additional phones: ${phones.slice(1).join(", ")}`);
      }
    }
  }

  // Useful unmapped columns into notes (skip pure contact duplicates)
  for (const [header, value] of Object.entries(data)) {
    const mapped = mapping[header];
    const v = normalizeWhitespace(value);
    if (!v) continue;
    if (mapped) continue;
    if (isValidEmail(v) || extractPhoneCandidates(v).length) continue;
    leftovers.push(`${header}: ${v}`);
  }

  for (const piece of leftovers) {
    record.crm_note = appendNote(record.crm_note, piece);
  }

  record = sanitizeCrmRecord(record);
  return record;
}

export function shouldSkipRecord(record: CrmRecord): string | null {
  if (hasContactInfo(record)) return null;
  return "missing email and mobile";
}