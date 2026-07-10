# GrowEasy CSV Importer — Backend

Express + TypeScript API for AI-powered CRM field extraction.

## Scripts

```bash
npm install
cp .env.example .env
npm run dev
```

## Endpoints

- `GET /api/health`
- `POST /api/preview` (multipart `file`)
- `POST /api/import` (multipart `file`)

## Environment

| Variable | Description |
| --- | --- |
| `PORT` | API port (default `4000`) |
| `OPENAI_API_KEY` | OpenAI key (optional; heuristic fallback without it) |
| `OPENAI_MODEL` | Model name (default `gpt-4o-mini`) |
| `AI_BATCH_SIZE` | Rows per AI batch |
| `AI_MAX_RETRIES` | Retry count for failed batches |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated |