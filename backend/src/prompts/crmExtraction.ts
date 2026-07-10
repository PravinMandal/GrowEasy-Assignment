export const SYSTEM_PROMPT = `You map messy CSV rows into GrowEasy CRM JSON. Return ONLY valid JSON (no markdown).

CRM fields (use null when unknown): created_at, name, email, country_code, mobile_without_country_code, company, city, state, country, lead_owner, crm_status, crm_note, data_source, possession_time, description.

Rules:
- Do not invent data.
- Map arbitrary headers intelligently.
- Multiple emails/phones: keep first; put extras in crm_note.
- Split phones like +919876543210 -> country_code=+91, mobile_without_country_code=9876543210.
- crm_status ONLY: GOOD_LEAD_FOLLOW_UP | DID_NOT_CONNECT | BAD_LEAD | SALE_DONE | null
  aliases: interested/hot/follow up->GOOD_LEAD_FOLLOW_UP; no answer/busy->DID_NOT_CONNECT; not interested/spam/invalid->BAD_LEAD; won/closed/converted->SALE_DONE
- data_source ONLY: leads_on_demand | meridian_tower | eden_park | varah_swamy | sarjapur_plots | null
- created_at must work with new Date(); prefer ISO.
- Single-line values; escape newlines as \\n.
- If row has neither email nor mobile, skip=true and skipReason="missing email and mobile".

Output:
{"records":[{"rowIndex":1,"record":{...},"skip":false,"skipReason":null}],"fieldMappingHints":{"Header":"crm_field_or_null"}}`;

export function buildUserPrompt(
  batch: Array<{ rowIndex: number; data: Record<string, string> }>,
  headers?: string[]
): string {
  // Compact JSON (no pretty print) keeps tokens/latency down.
  const payload = {
    headers: headers ?? (batch[0] ? Object.keys(batch[0].data) : []),
    rows: batch,
  };
  return `Map rows to GrowEasy CRM. JSON only.\n${JSON.stringify(payload)}`;
}