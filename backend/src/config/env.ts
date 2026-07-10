import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_BASE_URL: z.string().optional().default("https://api.openai.com/v1"),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  /** chat = Chat Completions API; responses = Responses API */
  OPENAI_API_MODE: z.enum(["chat", "responses"]).default("chat"),
  AI_BATCH_SIZE: z.coerce.number().min(1).max(50).default(20),
  AI_MAX_RETRIES: z.coerce.number().min(0).max(8).default(1),
  AI_CONCURRENCY: z.coerce.number().min(1).max(8).default(3),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().min(5000).max(120000).default(45000),
  /** If true, try alternate API mode when primary fails */
  AI_TRY_FALLBACK_MODE: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true" || v === "1")
    .default(false),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  NODE_ENV: z.string().default("development"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const hasOpenAIKey = Boolean(
  env.OPENAI_API_KEY && env.OPENAI_API_KEY !== "your_openai_api_key_here"
);