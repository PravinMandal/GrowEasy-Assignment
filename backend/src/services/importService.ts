import { env, hasOpenAIKey } from "../config/env.js";
import type { CrmRecord, ImportResult, SkippedRecord, SourceRow } from "../types/crm.js";
import { AiExtractionService } from "./aiExtraction.js";
import {
  inferFieldMapping,
  mapRowHeuristically,
  shouldSkipRecord,
} from "./heuristicMapper.js";
import { chunkArray, parseCsvBuffer } from "./csvParser.js";

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (!items.length) return [];
  const results = new Array<R>(items.length);
  let next = 0;

  async function run() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => run())
  );
  return results;
}

/**
 * If core CRM columns are already recognizable, heuristic mapping is enough
 * and dramatically faster than waiting on LLM round-trips.
 */
function canUseFastHeuristic(headers: string[]): {
  ok: boolean;
  mapping: ReturnType<typeof inferFieldMapping>;
  mappedCore: string[];
} {
  const mapping = inferFieldMapping(headers);
  const mapped = new Set(Object.values(mapping).filter(Boolean));
  const hasName = mapped.has("name");
  const hasEmail = mapped.has("email");
  const hasMobile = mapped.has("mobile_without_country_code");
  const hasContact = hasEmail || hasMobile;
  // Require identity + contact + at least one extra contextual field
  const extras = [
    "created_at",
    "company",
    "crm_status",
    "city",
    "crm_note",
    "data_source",
    "lead_owner",
  ].filter((f) => mapped.has(f as any));

  const ok = hasName && hasContact && extras.length >= 1;
  return {
    ok,
    mapping,
    mappedCore: [...mapped] as string[],
  };
}

export class ImportService {
  async importCsv(
    buffer: Buffer
  ): Promise<ImportResult & { ai?: any }> {
    const started = Date.now();
    const parsed = parseCsvBuffer(buffer);

    console.log(
      `[Import] Starting import rows=${parsed.totalRows} headers=${parsed.headers.join(" | ")} batchSize=${env.AI_BATCH_SIZE} concurrency=${env.AI_CONCURRENCY}`
    );

    // -------- Fast path: confident local mapping (ms, not tens of seconds) --------
    const fast = canUseFastHeuristic(parsed.headers);
    if (fast.ok) {
      console.log(
        `[Import] FAST PATH heuristic mapping (core fields present: ${fast.mappedCore.join(", ")})`
      );
      const records: CrmRecord[] = [];
      const skipped: SkippedRecord[] = [];

      for (const row of parsed.rows) {
        const record = mapRowHeuristically(row, fast.mapping);
        const reason = shouldSkipRecord(record);
        if (reason) {
          skipped.push({
            rowIndex: row.rowIndex,
            reason,
            original: row.data,
          });
        } else {
          records.push(record);
        }
      }

      const ms = Date.now() - started;
      console.log(
        `[Import] Done FAST imported=${records.length} skipped=${skipped.length} upstreamRequests=0 ms=${ms}`
      );

      return {
        success: true,
        records,
        skipped,
        summary: {
          totalRows: parsed.totalRows,
          totalImported: records.length,
          totalSkipped: skipped.length,
          batchesProcessed: 0,
          processingMs: ms,
          usedFallback: true,
        },
        fieldMappingHints: Object.fromEntries(
          Object.entries(fast.mapping).map(([k, v]) => [k, v])
        ),
        ai: {
          configured: hasOpenAIKey,
          baseUrl: hasOpenAIKey ? env.OPENAI_BASE_URL : null,
          model: hasOpenAIKey ? env.OPENAI_MODEL : null,
          mode: hasOpenAIKey ? env.OPENAI_API_MODE : null,
          upstreamRequests: 0,
          usedFallback: true,
          fastPath: true,
          traces: [],
        },
      };
    }

    // -------- AI path: ambiguous/messy schemas --------
    if (!hasOpenAIKey) {
      // No key and not fast-pathable: still heuristic everything
      console.log("[Import] No AI key — full heuristic mapping");
      const mapping = inferFieldMapping(parsed.headers);
      const records: CrmRecord[] = [];
      const skipped: SkippedRecord[] = [];
      for (const row of parsed.rows) {
        const record = mapRowHeuristically(row, mapping);
        const reason = shouldSkipRecord(record);
        if (reason) skipped.push({ rowIndex: row.rowIndex, reason, original: row.data });
        else records.push(record);
      }
      return {
        success: true,
        records,
        skipped,
        summary: {
          totalRows: parsed.totalRows,
          totalImported: records.length,
          totalSkipped: skipped.length,
          batchesProcessed: 0,
          processingMs: Date.now() - started,
          usedFallback: true,
        },
        fieldMappingHints: Object.fromEntries(
          Object.entries(mapping).map(([k, v]) => [k, v])
        ),
        ai: {
          configured: false,
          baseUrl: null,
          model: null,
          mode: null,
          upstreamRequests: 0,
          usedFallback: true,
          fastPath: true,
          traces: [],
        },
      };
    }

    const batches = chunkArray(parsed.rows, env.AI_BATCH_SIZE);

    const batchResults = await mapPool(
      batches,
      env.AI_CONCURRENCY,
      async (batch, index) => {
        const ai = new AiExtractionService();
        console.log(
          `[Import] AI Batch ${index + 1}/${batches.length} size=${batch.length}`
        );
        const result = await ai.extractBatch(batch as SourceRow[]);
        return { result, ai };
      }
    );

    const records: CrmRecord[] = [];
    const skipped: SkippedRecord[] = [];
    let fieldMappingHints: Record<string, string | null> | undefined;
    let upstreamRequests = 0;
    let usedFallback = false;
    const traces: any[] = [];

    for (const { result, ai } of batchResults) {
      const debug = ai.debugInfo;
      upstreamRequests += debug.upstreamRequests;
      usedFallback = usedFallback || debug.usedFallback;
      traces.push(...debug.traces);

      if (!fieldMappingHints && result.fieldMappingHints) {
        fieldMappingHints = result.fieldMappingHints;
      }
      for (const item of result.items) {
        if (item.skip || !item.record) {
          skipped.push({
            rowIndex: item.rowIndex,
            reason: item.skipReason || "skipped",
            original: item.original,
          });
        } else {
          records.push(item.record);
        }
      }
    }

    skipped.sort((a, b) => a.rowIndex - b.rowIndex);

    const ms = Date.now() - started;
    console.log(
      `[Import] Done AI imported=${records.length} skipped=${skipped.length} upstreamRequests=${upstreamRequests} usedFallback=${usedFallback} ms=${ms}`
    );

    return {
      success: true,
      records,
      skipped,
      summary: {
        totalRows: parsed.totalRows,
        totalImported: records.length,
        totalSkipped: skipped.length,
        batchesProcessed: batches.length,
        processingMs: ms,
        usedFallback,
      },
      fieldMappingHints,
      ai: {
        configured: true,
        baseUrl: env.OPENAI_BASE_URL,
        model: env.OPENAI_MODEL,
        mode: env.OPENAI_API_MODE,
        upstreamRequests,
        usedFallback,
        fastPath: false,
        traces,
      },
    };
  }
}