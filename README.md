# GrowEasy AI CSV Importer

Production-ready assignment submission for **GrowEasy Software Developer (Intern / Full-Time)**.

An AI-powered CSV importer that maps arbitrary lead exports into the **GrowEasy CRM** schema — regardless of column names or source system.

Website reference: [groweasy.ai](https://groweasy.ai)

---

## What this solves

Parsing CSV is easy. The hard part is accepting messy real-world exports:

- Facebook Lead Ads
- Google Ads exports
- Real-estate CRM dumps
- Sales reports
- Marketing agency sheets
- Manually created spreadsheets

This app previews raw rows first, waits for user confirmation, then extracts GrowEasy CRM fields with OpenAI (plus a strong heuristic fallback for demos without an API key).

---

## Features

### Frontend
- Drag & drop + file picker upload
- Client-side CSV parse (no AI on upload)
- Responsive preview table with sticky headers, search, horizontal/vertical scroll
- Confirm Import gate before backend call
- Loading / error / empty states
- Results table for imported + skipped rows
- Summary metrics (total / imported / skipped / processing time)
- Export results as JSON or CSV
- Minimal blue / white / black UI (no gradients)

### Backend
- `multipart/form-data` CSV upload
- Robust CSV parsing (quoted fields, BOM, uneven columns)
- Batched AI extraction with retries + exponential backoff
- Strict CRM field sanitization and status/source normalization
- Skip records missing both email and mobile
- Deterministic heuristic mapper fallback
- Typed Express architecture (routes → services → utils)
- Unit tests for parser / normalizer / mapper

### Bonus included
- Progress indicators during AI processing
- Retry mechanism for failed AI batches
- Sample datasets with different schemas
- Docker Compose setup
- Deployment guide (Vercel + Railway/Render)
- Thorough README

> Database intentionally omitted (optional in the assignment). The system is fully stateless.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express, TypeScript, Multer, csv-parse, Zod |
| AI | OpenAI Chat Completions (`gpt-4o-mini` by default) |
| Fallback | Header-alias + regex heuristic mapper |

---

## Project structure

```text
.
├── backend/                  # Express API
│   ├── src/
│   │   ├── config/           # Env validation
│   │   ├── middleware/       # Upload + error handling
│   │   ├── prompts/          # AI system prompt
│   │   ├── routes/           # REST endpoints
│   │   ├── services/         # CSV, AI, import orchestration
│   │   ├── types/            # CRM contracts
│   │   └── utils/            # Normalization helpers
│   └── README.md
├── frontend/                 # Next.js UI
│   ├── src/
│   │   ├── app/              # App Router
│   │   ├── components/       # UI components
│   │   ├── lib/              # API + CSV helpers
│   │   └── types/
│   └── README.md
├── sample-data/              # Example CSVs (different schemas)
├── docker-compose.yml
├── DEPLOYMENT.md
└── README.md
```

---

## Quick start

### Prerequisites
- Node.js 18+
- npm 9+
- OpenAI API key (optional for local demo)

### Install

```bash
# backend
cd backend
npm install
cp .env.example .env

# frontend
cd ../frontend
npm install
cp .env.local.example .env.local
```

Or from repo root:

```bash
npm run install:all
```

### Configure

`backend/.env`

```env
PORT=4000
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
AI_BATCH_SIZE=15
AI_MAX_RETRIES=3
CORS_ORIGIN=http://localhost:3000
```

`frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

> Without `OPENAI_API_KEY`, import still works using heuristic mapping so reviewers can complete the full flow immediately.

### Run

```bash
# from repo root (both services)
npm run dev

# or separately
npm run dev:backend
npm run dev:frontend
```

- Frontend: http://localhost:3000
- Backend health: http://localhost:4000/api/health

### Try sample files

| File | Notes |
| --- | --- |
| `sample-data/facebook_leads.csv` | Messy marketing headers + multi-contact row |
| `sample-data/google_ads_export.csv` | Alternate headers + `DD/MM/YYYY` dates |
| `sample-data/real_estate_crm.csv` | Near-CRM naming + intentional skip row |

---

## API

### `GET /api/health`
Health check + AI mode metadata.

### `POST /api/preview`
Multipart field: `file`  
Parses CSV and returns headers + preview rows. **No AI.**

### `POST /api/import`
Multipart field: `file`

Pipeline:
1. Validate CSV upload
2. Parse rows
3. Batch rows (`AI_BATCH_SIZE`)
4. Extract CRM fields via OpenAI JSON response
5. Sanitize / normalize
6. Skip rows without email **and** mobile
7. Retry failed batches with backoff
8. Fall back to heuristics if AI is unavailable

#### Example response shape

```json
{
  "success": true,
  "records": [
    {
      "created_at": "2026-05-13T14:20:48.000Z",
      "name": "John Doe",
      "email": "john.doe@example.com",
      "country_code": "+91",
      "mobile_without_country_code": "9876543210",
      "company": "GrowEasy",
      "city": "Mumbai",
      "state": null,
      "country": null,
      "lead_owner": null,
      "crm_status": "GOOD_LEAD_FOLLOW_UP",
      "crm_note": "Client is asking to reschedule demo",
      "data_source": null,
      "possession_time": null,
      "description": null
    }
  ],
  "skipped": [
    { "rowIndex": 5, "reason": "missing email and mobile" }
  ],
  "summary": {
    "totalRows": 6,
    "totalImported": 5,
    "totalSkipped": 1,
    "batchesProcessed": 1,
    "processingMs": 842,
    "usedFallback": false
  }
}
```

---

## CRM extraction rules

Implemented in both the AI prompt and server-side post-processing:

| Rule | Behavior |
| --- | --- |
| `crm_status` | Only `GOOD_LEAD_FOLLOW_UP`, `DID_NOT_CONNECT`, `BAD_LEAD`, `SALE_DONE` |
| `data_source` | Only `leads_on_demand`, `meridian_tower`, `eden_park`, `varah_swamy`, `sarjapur_plots` (else blank) |
| `created_at` | Normalized for `new Date(created_at)` |
| Multiple emails | First kept; extras appended to `crm_note` |
| Multiple phones | First kept; extras appended to `crm_note` |
| Invalid contacts | Skip if neither email nor mobile present |
| Line breaks | Escaped as `\n` to keep rows CSV-safe |

---

## Scripts

```bash
npm run dev          # frontend + backend
npm run build        # compile both packages
npm run test         # backend unit tests
npm run lint         # typecheck both packages
npm run install:all  # install backend + frontend + root tooling
```

---

## Deployment (GitHub → Vercel + API host)

Full walkthrough: [DEPLOYMENT.md](./DEPLOYMENT.md)

**Recommended**
1. Deploy **backend** to Railway / Render (Node service, root `backend`)
2. Deploy **frontend** to Vercel (root directory `frontend`)
3. Set `NEXT_PUBLIC_API_URL` to the backend URL
4. Set backend `CORS_ORIGIN` to the Vercel URL
5. Set `OPENAI_API_KEY` on the backend

Docker (optional):

```bash
docker compose up --build
```

---

## Evaluation alignment

| Criterion | How this project addresses it |
| --- | --- |
| AI prompt engineering | Strict system prompt, JSON-only output, status/source constraints, multi-email/phone rules |
| Backend quality | Layered services, Zod env validation, batching, retries, typed contracts, error middleware |
| Frontend quality | Multi-step UX, loading/error states, sticky responsive tables, confirm-before-import |
| Code quality | TypeScript end-to-end, modular folders, reusable components, unit tests |
| Production readiness | Env config, CORS, file size limits, fallback path, deployment docs, Docker |

---

## Position applied for

**Software Developer Intern** *(or Full-Time — update before emailing)*

---

## Submission checklist

- [x] Public GitHub repository (after you push)
- [x] README with setup instructions
- [x] Hosted application URL (after Vercel/Railway deploy)
- [x] Position applied for noted above

Email: `varun@groweasy.ai`

---

## License

Built for the GrowEasy hiring assignment.