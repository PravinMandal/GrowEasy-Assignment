# Deployment Guide (GitHub + Vercel)

This monorepo is designed for:
- **Frontend** on [Vercel](https://vercel.com)
- **Backend** on [Railway](https://railway.app) / [Render](https://render.com) / any Node host

## 1. Push to GitHub

```bash
git add .
git commit -m "feat: GrowEasy AI CSV Importer assignment"
git branch -M main
git remote add origin https://github.com/<your-username>/groweasy-csv-importer.git
git push -u origin main
```

## 2. Deploy backend first

### Railway
1. New project → Deploy from GitHub
2. Root directory: `backend`
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Env vars:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL=gpt-4o-mini`
   - `CORS_ORIGIN=https://your-frontend.vercel.app`
   - `PORT` (Railway sets this automatically; app reads `PORT`)

### Render
1. New Web Service from repo
2. Root: `backend`
3. Build: `npm install && npm run build`
4. Start: `npm start`
5. Same env vars as above

Copy the public backend URL, e.g. `https://groweasy-api.onrender.com`.

## 3. Deploy frontend on Vercel

1. Import GitHub repository in Vercel
2. Framework: Next.js
3. Root Directory: `frontend`
4. Environment variable:
   - `NEXT_PUBLIC_API_URL=https://your-backend-url`
5. Deploy

## 4. Verify

1. Open frontend URL
2. Upload `sample-data/facebook_leads.csv`
3. Preview → Confirm import → Review CRM results

## Notes

- Vercel is ideal for the Next.js UI.
- Express multipart + long AI batch jobs are better on Railway/Render than on Vercel serverless.
- If you only deploy frontend without backend, import calls will fail until `NEXT_PUBLIC_API_URL` points to a live API.
