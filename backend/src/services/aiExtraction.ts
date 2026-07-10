import { z } from "zod";
import { env, hasOpenAIKey } from "../config/env.js";
import { SYSTEM_PROMPT, buildUserPrompt } from "../prompts/crmExtraction.js";
import type { CrmRecord, SourceRow } from "../types/crm.js";
import { sanitizeCrmRecord } from "../utils/normalize.js";
import {
  inferFieldMapping,
  mapRowHeuristically,
  shouldSkipRecord,
} from "./heuristicMapper.js";

const aiRecordSchema = z.object({
  rowIndex: z.number(),
  record: z
    .object({
      created_at: z.any().nullable().optional(),
      name: z.any().nullable().optional(),
      email: z.any().nullable().optional(),
      country_code: z.any().nullable().optional(),
      mobile_without_country_code: z.any().nullable().optional(),
      company: z.any().nullable().optional(),
      city: z.any().nullable().optional(),
      state: z.any().nullable().optional(),
      country: z.any().nullable().optional(),
      lead_owner: z.any().nullable().optional(),
      crm_status: z.any().nullable().optional(),
      crm_note: z.any().nullable().optional(),
      data_source: z.any().nullable().optional(),
      possession_time: z.any().nullable().optional(),
      description: z.any().nullable().optional(),
    })
    .passthrough(),
  skip: z.boolean().optional(),
  skipReason: z.string().nullable().optional(),
});

const aiResponseSchema = z.object({
  records: z.array(aiRecordSchema),
  fieldMappingHints: z.record(z.string().nullable()).optional(),
});

export interface ExtractedBatchItem {
  rowIndex: number;
  record: CrmRecord | null;
  skip: boolean;
  skipReason: string | null;
  original: Record<string, string>;
}

export interface AiCallTrace {
  endpoint: string;
  model: string;
  ok: boolean;
  status?: number;
  ms: number;
  error?: string;
  responsePreview?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonPayload(content: string): unknown {
  const trimmed = content.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("AI response was not valid JSON");
  }
}

function baseUrl(): string {
  return env.OPENAI_BASE_URL.replace(/\/$/, "");
}

/** Strip empty values to shrink prompt tokens. */
function compactRow(row: SourceRow): { rowIndex: number; data: Record<string, string> } {
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(row.data)) {
    const t = (v ?? "").trim();
    if (t) data[k] = t;
  }
  return { rowIndex: row.rowIndex, data };
}

export class AiExtractionService {
  private usedFallback = false;
  private traces: AiCallTrace[] = [];
  private upstreamRequests = 0;

  get isUsingFallback(): boolean {
    return this.usedFallback || !hasOpenAIKey;
  }

  get debugInfo() {
    return {
      configured: hasOpenAIKey,
      baseUrl: hasOpenAIKey ? env.OPENAI_BASE_URL : null,
      model: hasOpenAIKey ? env.OPENAI_MODEL : null,
      mode: hasOpenAIKey ? env.OPENAI_API_MODE : null,
      upstreamRequests: this.upstreamRequests,
      usedFallback: this.isUsingFallback,
      traces: this.traces,
    };
  }

  async extractBatch(rows: SourceRow[]): Promise<{
    items: ExtractedBatchItem[];
    fieldMappingHints?: Record<string, string | null>;
  }> {
    const headers = rows[0] ? Object.keys(rows[0].data) : [];
    const mapping = inferFieldMapping(headers);

    if (!hasOpenAIKey) {
      this.usedFallback = true;
      console.warn("[AI] No OPENAI_API_KEY configured — using heuristic fallback");
      return {
        items: rows.map((row) => this.finalizeHeuristic(row, mapping)),
        fieldMappingHints: Object.fromEntries(
          Object.entries(mapping).map(([k, v]) => [k, v])
        ),
      };
    }

    // Pre-skip obvious no-contact rows locally (saves AI tokens/latency)
    const needsAi: SourceRow[] = [];
    const preItems = new Map<number, ExtractedBatchItem>();

    for (const row of rows) {
      const heuristic = mapRowHeuristically(row, mapping);
      const skipReason = shouldSkipRecord(heuristic);
      // Only pre-skip when both contact fields are clearly absent in source too
      const sourceText = Object.values(row.data).join(" ");
      const hasAt = /@/.test(sourceText);
      const hasDigits = (sourceText.match(/\d/g) || []).length >= 8;
      if (skipReason && !hasAt && !hasDigits) {
        preItems.set(row.rowIndex, {
          rowIndex: row.rowIndex,
          record: null,
          skip: true,
          skipReason,
          original: row.data,
        });
      } else {
        needsAi.push(row);
      }
    }

    if (!needsAi.length) {
      return {
        items: rows.map(
          (row) =>
            preItems.get(row.rowIndex) ?? this.finalizeHeuristic(row, mapping)
        ),
        fieldMappingHints: Object.fromEntries(
          Object.entries(mapping).map(([k, v]) => [k, v])
        ),
      };
    }

    try {
      const aiResult = await this.callOpenAIWithRetry(needsAi, headers);
      const byIndex = new Map(aiResult.records.map((r) => [r.rowIndex, r]));

      const items: ExtractedBatchItem[] = rows.map((row) => {
        const pre = preItems.get(row.rowIndex);
        if (pre) return pre;

        const ai = byIndex.get(row.rowIndex);
        if (!ai) {
          return this.finalizeHeuristic(row, mapping);
        }

        if (ai.skip) {
          return {
            rowIndex: row.rowIndex,
            record: null,
            skip: true,
            skipReason: ai.skipReason || "skipped by AI",
            original: row.data,
          };
        }

        const sanitized = sanitizeCrmRecord(ai.record as Partial<CrmRecord>);
        if (!sanitized.email && !sanitized.mobile_without_country_code) {
          const heuristic = mapRowHeuristically(row, mapping);
          if (!sanitized.email) sanitized.email = heuristic.email;
          if (!sanitized.mobile_without_country_code) {
            sanitized.mobile_without_country_code =
              heuristic.mobile_without_country_code;
          }
          if (!sanitized.country_code) sanitized.country_code = heuristic.country_code;
          if (!sanitized.name) sanitized.name = heuristic.name;
        }

        const skipReason = shouldSkipRecord(sanitized);
        if (skipReason) {
          return {
            rowIndex: row.rowIndex,
            record: null,
            skip: true,
            skipReason,
            original: row.data,
          };
        }

        return {
          rowIndex: row.rowIndex,
          record: sanitized,
          skip: false,
          skipReason: null,
          original: row.data,
        };
      });

      return {
        items,
        fieldMappingHints: aiResult.fieldMappingHints,
      };
    } catch (error) {
      console.warn(
        "[AI] Batch extraction failed after upstream attempts, using heuristic fallback:",
        error instanceof Error ? error.message : error
      );
      this.usedFallback = true;
      return {
        items: rows.map((row) => {
          const pre = preItems.get(row.rowIndex);
          if (pre) return pre;
          return this.finalizeHeuristic(row, mapping);
        }),
        fieldMappingHints: Object.fromEntries(
          Object.entries(mapping).map(([k, v]) => [k, v])
        ),
      };
    }
  }

  private finalizeHeuristic(
    row: SourceRow,
    mapping: ReturnType<typeof inferFieldMapping>
  ): ExtractedBatchItem {
    const record = mapRowHeuristically(row, mapping);
    const skipReason = shouldSkipRecord(record);
    if (skipReason) {
      return {
        rowIndex: row.rowIndex,
        record: null,
        skip: true,
        skipReason,
        original: row.data,
      };
    }
    return {
      rowIndex: row.rowIndex,
      record,
      skip: false,
      skipReason: null,
      original: row.data,
    };
  }

  private async callOpenAIWithRetry(rows: SourceRow[], headers: string[]) {
    let lastError: unknown;
    const maxAttempts = env.AI_MAX_RETRIES + 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await this.callOpenAI(rows, headers);
      } catch (error) {
        lastError = error;
        console.warn(
          `[AI] Attempt ${attempt + 1}/${maxAttempts} failed: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        if (attempt < maxAttempts - 1) {
          const delay = Math.min(400 * 2 ** attempt, 2000);
          await sleep(delay);
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("AI extraction failed after retries");
  }

  private async callOpenAI(rows: SourceRow[], headers: string[]) {
    const primary = env.OPENAI_API_MODE;

    try {
      const content = await this.requestUpstream(primary, rows, headers);
      return this.parseAiContent(content);
    } catch (primaryError) {
      if (!env.AI_TRY_FALLBACK_MODE) {
        throw primaryError;
      }
      const secondary = primary === "responses" ? "chat" : "responses";
      console.warn(
        `[AI] Primary mode "${primary}" failed, trying "${secondary}"`,
        primaryError instanceof Error ? primaryError.message : primaryError
      );
      const content = await this.requestUpstream(secondary, rows, headers);
      return this.parseAiContent(content);
    }
  }

  private parseAiContent(content: string) {
    const json = extractJsonPayload(content);
    const parsed = aiResponseSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error(`AI JSON schema mismatch: ${parsed.error.message}`);
    }
    return parsed.data;
  }

  private async requestUpstream(
    mode: "chat" | "responses",
    rows: SourceRow[],
    headers: string[]
  ): Promise<string> {
    if (mode === "responses") {
      return this.callResponsesApi(rows, headers);
    }
    return this.callChatCompletions(rows, headers);
  }

  private async callChatCompletions(
    rows: SourceRow[],
    headers: string[]
  ): Promise<string> {
    const endpoint = `${baseUrl()}/chat/completions`;
    const compact = rows.map(compactRow);
    const body = {
      model: env.OPENAI_MODEL,
      temperature: 0,
      max_tokens: Math.min(4000, 180 * rows.length + 400),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(compact, headers) },
      ],
    };

    const raw = await this.postJson(endpoint, body);
    const content = raw?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error("Chat completions returned empty content");
    }
    return content;
  }

  private async callResponsesApi(
    rows: SourceRow[],
    headers: string[]
  ): Promise<string> {
    const endpoint = `${baseUrl()}/responses`;
    const compact = rows.map(compactRow);
    const body = {
      model: env.OPENAI_MODEL,
      temperature: 0,
      max_output_tokens: Math.min(4000, 180 * rows.length + 400),
      instructions: SYSTEM_PROMPT,
      input: buildUserPrompt(compact, headers),
    };

    const raw = await this.postJson(endpoint, body);

    if (typeof raw?.output_text === "string" && raw.output_text.trim()) {
      return raw.output_text;
    }

    const chunks: string[] = [];
    for (const item of raw?.output ?? []) {
      for (const part of item?.content ?? []) {
        if (typeof part?.text === "string") chunks.push(part.text);
      }
    }
    const joined = chunks.join("\n").trim();
    if (!joined) {
      throw new Error("Responses API returned empty content");
    }
    return joined;
  }

  private async postJson(endpoint: string, body: unknown): Promise<any> {
    this.upstreamRequests += 1;
    const started = Date.now();
    console.log(
      `[AI] UPSTREAM REQUEST #${this.upstreamRequests} → POST ${endpoint} model=${env.OPENAI_MODEL}`
    );

    let status = 0;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(env.AI_REQUEST_TIMEOUT_MS),
      });
      status = res.status;
      const responseText = await res.text();
      const ms = Date.now() - started;
      const preview = responseText.slice(0, 180).replace(/\s+/g, " ");

      console.log(
        `[AI] UPSTREAM RESPONSE #${this.upstreamRequests} ← status=${status} ms=${ms}`
      );

      if (!res.ok) {
        const errMsg = `Upstream HTTP ${status}: ${preview || res.statusText}`;
        this.traces.push({
          endpoint,
          model: env.OPENAI_MODEL,
          ok: false,
          status,
          ms,
          error: errMsg,
          responsePreview: preview,
        });
        throw new Error(errMsg);
      }

      this.traces.push({
        endpoint,
        model: env.OPENAI_MODEL,
        ok: true,
        status,
        ms,
        responsePreview: preview,
      });

      return JSON.parse(responseText);
    } catch (error) {
      const ms = Date.now() - started;
      const message = error instanceof Error ? error.message : String(error);
      if (!this.traces.some((t) => t.endpoint === endpoint && t.ms === ms && !t.ok)) {
        this.traces.push({
          endpoint,
          model: env.OPENAI_MODEL,
          ok: false,
          status: status || undefined,
          ms,
          error: message,
        });
      }
      console.error(
        `[AI] UPSTREAM ERROR #${this.upstreamRequests} ${endpoint} (${ms}ms):`,
        message
      );
      throw error;
    }
  }
}