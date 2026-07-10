import {
  CRM_STATUS_VALUES,
  DATA_SOURCE_VALUES,
  type CrmRecord,
  type CrmStatus,
  type DataSource,
} from "../types/crm.js";

export function emptyCrmRecord(): CrmRecord {
  return {
    created_at: null,
    name: null,
    email: null,
    country_code: null,
    mobile_without_country_code: null,
    company: null,
    city: null,
    state: null,
    country: null,
    lead_owner: null,
    crm_status: null,
    crm_note: null,
    data_source: null,
    possession_time: null,
    description: null,
  };
}

export function normalizeWhitespace(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).replace(/\r\n|\r|\n/g, "\\n").trim();
  return text.length ? text : null;
}

export function isValidEmail(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[^\s@;,"<>]+@[^\s@;,"<>]+\.[^\s@;,"<>]+$/.test(value.trim());
}

export function extractEmails(text: string): string[] {
  const matches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi);
  return matches ? Array.from(new Set(matches.map((m) => m.trim().toLowerCase()))) : [];
}

function looksLikeDateFragment(value: string): boolean {
  // Avoid treating timestamps/dates as phone numbers
  if (/\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(value)) return true;
  if (/\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(value)) return true;
  if (/T\d{2}:\d{2}/.test(value)) return true;
  if (/^\d{4}$/.test(value.replace(/\D/g, "")) && value.includes("-")) return true;
  return false;
}

export function extractPhoneCandidates(text: string): string[] {
  if (!text || looksLikeDateFragment(text)) return [];

  const matches = text.match(/(?:\+?\d[\d\s().-]{7,}\d)/g);
  if (!matches) return [];

  return Array.from(
    new Set(
      matches
        .map((m) => m.trim())
        .filter((m) => {
          if (looksLikeDateFragment(m)) return false;
          const digits = m.replace(/\D/g, "");
          // Reject pure year-like or too short / too long
          if (digits.length < 10 || digits.length > 15) return false;
          // Reject values that are clearly timestamps like 20260513142048
          if (/^20\d{12,}$/.test(digits)) return false;
          return true;
        })
    )
  );
}

/**
 * Prefer real-world country codes. For India-heavy CRM data, +91 + 10 digits is common.
 */
export function splitCountryAndMobile(raw: string): {
  countryCode: string | null;
  mobile: string | null;
} {
  const cleaned = raw.trim();
  if (!cleaned) return { countryCode: null, mobile: null };

  const compact = cleaned.replace(/[^\d+]/g, "");
  const digits = cleaned.replace(/\D/g, "");

  // +91XXXXXXXXXX (India)
  if (/^\+?91\d{10}$/.test(compact.replace(/\s/g, "")) || /^91\d{10}$/.test(digits)) {
    return { countryCode: "+91", mobile: digits.slice(-10) };
  }

  // +1XXXXXXXXXX (US/CA)
  if (/^\+?1\d{10}$/.test(compact.replace(/\s/g, "")) || (digits.length === 11 && digits.startsWith("1"))) {
    return { countryCode: "+1", mobile: digits.slice(-10) };
  }

  // Generic E.164-ish: +CC + national number where national is 8-12 digits
  const plus = compact.match(/^\+(\d{1,3})(\d{8,12})$/);
  if (plus) {
    // Prefer 2-digit country codes when remaining length is 10 (common pattern)
    if (digits.length >= 11) {
      const two = digits.slice(0, 2);
      const restTwo = digits.slice(2);
      if (restTwo.length === 10) {
        return { countryCode: `+${two}`, mobile: restTwo };
      }
    }
    return { countryCode: `+${plus[1]}`, mobile: plus[2] };
  }

  // Plain 10-digit mobile -> default +91 for this assignment domain
  if (digits.length === 10) {
    return { countryCode: "+91", mobile: digits };
  }

  if (digits.length > 10) {
    return {
      countryCode: `+${digits.slice(0, digits.length - 10)}`,
      mobile: digits.slice(-10),
    };
  }

  return { countryCode: null, mobile: digits || null };
}

export function normalizeCrmStatus(value: unknown): CrmStatus | null {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).trim().toUpperCase().replace(/[\s-]+/g, "_");

  const aliases: Record<string, CrmStatus> = {
    GOOD_LEAD_FOLLOW_UP: "GOOD_LEAD_FOLLOW_UP",
    GOOD_LEAD: "GOOD_LEAD_FOLLOW_UP",
    FOLLOW_UP: "GOOD_LEAD_FOLLOW_UP",
    HOT: "GOOD_LEAD_FOLLOW_UP",
    HOT_LEAD: "GOOD_LEAD_FOLLOW_UP",
    INTERESTED: "GOOD_LEAD_FOLLOW_UP",
    DID_NOT_CONNECT: "DID_NOT_CONNECT",
    DNC: "DID_NOT_CONNECT",
    NO_ANSWER: "DID_NOT_CONNECT",
    NOT_CONNECTED: "DID_NOT_CONNECT",
    BUSY: "DID_NOT_CONNECT",
    BAD_LEAD: "BAD_LEAD",
    NOT_INTERESTED: "BAD_LEAD",
    INVALID: "BAD_LEAD",
    SPAM: "BAD_LEAD",
    SALE_DONE: "SALE_DONE",
    WON: "SALE_DONE",
    CLOSED: "SALE_DONE",
    CONVERTED: "SALE_DONE",
  };

  if (aliases[raw]) return aliases[raw];
  if ((CRM_STATUS_VALUES as readonly string[]).includes(raw)) {
    return raw as CrmStatus;
  }
  return null;
}

export function normalizeDataSource(value: unknown): DataSource | null {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  const aliases: Record<string, DataSource> = {
    leads_on_demand: "leads_on_demand",
    lod: "leads_on_demand",
    facebook: "leads_on_demand",
    google_ads: "leads_on_demand",
    google: "leads_on_demand",
    meridian_tower: "meridian_tower",
    meridian: "meridian_tower",
    eden_park: "eden_park",
    eden: "eden_park",
    varah_swamy: "varah_swamy",
    varah: "varah_swamy",
    sarjapur_plots: "sarjapur_plots",
    sarjapur: "sarjapur_plots",
  };

  if (aliases[raw]) return aliases[raw];
  if ((DATA_SOURCE_VALUES as readonly string[]).includes(raw)) {
    return raw as DataSource;
  }
  return null;
}

export function normalizeCreatedAt(value: unknown): string | null {
  const text = normalizeWhitespace(value);
  if (!text) return null;

  const direct = new Date(text);
  if (!Number.isNaN(direct.getTime())) {
    return direct.toISOString();
  }

  const dmy = text.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    const hour = Number(dmy[4] ?? 0);
    const minute = Number(dmy[5] ?? 0);
    const second = Number(dmy[6] ?? 0);
    const dt = new Date(Date.UTC(year, month, day, hour, minute, second));
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }

  return null;
}

export function hasContactInfo(record: CrmRecord): boolean {
  return Boolean(
    (record.email && isValidEmail(record.email)) ||
      (record.mobile_without_country_code &&
        record.mobile_without_country_code.replace(/\D/g, "").length >= 8)
  );
}

export function sanitizeCrmRecord(input: Partial<CrmRecord>): CrmRecord {
  const record = emptyCrmRecord();

  record.created_at = normalizeCreatedAt(input.created_at);
  record.name = normalizeWhitespace(input.name);

  // Emails: support multi-email fields
  const emailRaw = normalizeWhitespace(input.email);
  if (emailRaw) {
    const emails = extractEmails(emailRaw);
    if (emails.length) {
      record.email = emails[0];
      if (emails.length > 1) {
        record.crm_note = appendNote(
          null,
          `Additional emails: ${emails.slice(1).join(", ")}`
        );
      }
    } else if (isValidEmail(emailRaw)) {
      record.email = emailRaw.toLowerCase();
    } else {
      record.crm_note = appendNote(null, `Invalid email candidate: ${emailRaw}`);
    }
  }

  record.country_code = normalizeWhitespace(input.country_code);
  record.mobile_without_country_code =
    normalizeWhitespace(input.mobile_without_country_code) ?? null;
  record.company = normalizeWhitespace(input.company);
  record.city = normalizeWhitespace(input.city);
  record.state = normalizeWhitespace(input.state);
  record.country = normalizeWhitespace(input.country);
  record.lead_owner = normalizeWhitespace(input.lead_owner);
  record.crm_status = normalizeCrmStatus(input.crm_status);
  record.crm_note = appendNote(record.crm_note, normalizeWhitespace(input.crm_note) || "");
  if (record.crm_note === "") record.crm_note = null;
  record.data_source = normalizeDataSource(input.data_source);
  record.possession_time = normalizeWhitespace(input.possession_time);
  record.description = normalizeWhitespace(input.description);

  if (record.email && !isValidEmail(record.email)) {
    record.crm_note = appendNote(
      record.crm_note,
      `Invalid email candidate: ${record.email}`
    );
    record.email = null;
  }

  if (record.country_code && !record.country_code.startsWith("+")) {
    const codeDigits = record.country_code.replace(/\D/g, "");
    record.country_code = codeDigits ? `+${codeDigits}` : null;
  }

  if (record.mobile_without_country_code) {
    const split = splitCountryAndMobile(
      record.mobile_without_country_code.startsWith("+")
        ? record.mobile_without_country_code
        : `${record.country_code ?? ""}${record.mobile_without_country_code}`
    );
    if (split.mobile) record.mobile_without_country_code = split.mobile;
    if (!record.country_code && split.countryCode) {
      record.country_code = split.countryCode;
    }
  }

  return record;
}

export function appendNote(existing: string | null, addition: string): string {
  if (!addition) return existing || "";
  if (!existing) return addition;
  if (existing.includes(addition)) return existing;
  return `${existing}; ${addition}`;
}