# ECOBIN

ECOBIN is a full-stack waste collection and recycling management platform (Next.js frontend + Express/TypeScript API + MongoDB).

- **Repo:** https://github.com/ibtesammahid/EcoBin-Full-Stack-Project-A10.git
- **Live frontend:** *(not deployed from this environment — see Deployment)*
- **Live backend / health:** *(not deployed from this environment — see Deployment)*

## Roles
- **Customer** — register/login (email+password or Google), complete profile phone, browse categories/areas, submit multi-item pickup requests, track status/history, pay confirmed fees (Stripe test checkout), view dashboard and notifications.
- **Operator** — view assigned requests, schedule pickups, record collection/actual weights + proof image, confirm final fee, record recycling/sorting per item, complete requests; operator dashboard.
- **Admin** — manage service areas, waste categories, operator accounts, recycling centers; review/approve/reject/reassign requests; admin dashboard/analytics and per-operator stats.

## Features
- JWT-protected role-based API (Better Auth JWT verified by backend via JWKS; fresh token per API call, no automatic 401 retry).
- Pickup workflow: `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED` (plus rejection/cancellation rules, reassignment clears schedule, frozen price snapshots, server-calculated final fee).
- Stripe **test-mode** sandbox checkout (initiate/verify/cancel, idempotent settlement, verified-payment totals). No real charges.
- Cloudinary-hosted images (categories/avatars/proof) validated against configured cloud; secrets server-side.
- Admin/operator/customer dashboards with real MongoDB aggregations (Recharts on frontend).
- Notifications, request history/timeline, recycling center processing records.
- Gemini-backed assistant endpoint (`/api/ai/chat`) grounded to public catalog data (server-side key).

## Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind/shadcn, Recharts, Better Auth (+ Mongo adapter, JWT plugin).
- **Backend:** Node/Express 5, TypeScript, native MongoDB driver, `jose` (JWKS JWT verify), Stripe SDK (test), Cloudinary (uploads), Gemini API.
- **DB:** MongoDB (Atlas replica set recommended/required for payment/request transaction paths).

## Project layout
- `frontend/` — Next.js app (own `package.json`/lockfile). See `frontend/AGENTS.md` for Next.js agent guidance.
- `backend/` — Express API (own `package.json`/lockfile).

## Setup (local)
Prereqs: Node 24+, npm, a MongoDB replica set (Atlas works), Cloudinary product env, Google OAuth web client (optional but supported), Stripe test secret key (for payments), Gemini key (for AI).

1. **Install** (per package):
   - `cd backend && npm ci`
   - `cd frontend && npm ci`
2. **Environment** — copy examples and fill values (never commit secrets):
   - `backend/.env.example` → `backend/.env`
   - `frontend/.env.example` → `frontend/.env.local`
   - Keep `BETTER_AUTH_URL` and `JWT_AUDIENCE` identical between frontend and backend. Use the same Atlas URI/DB names.
3. **Google OAuth (if used):** register redirect `http://localhost:3000/api/auth/callback/google` (local) and `https://<frontend-host>/api/auth/callback/google` (prod/preview). For previews use the exact preview host as `BETTER_AUTH_URL` and add approved preview origins to backend `CLIENT_URLS` / frontend `CLIENT_URLS`.
4. **Run dev:**
   - backend: `cd backend && npm run dev` (default `http://localhost:5000`, health `GET /api/health`)
   - frontend: `cd frontend && npm run dev` (`http://localhost:3000`)
5. **Bootstrap an admin (one-time, private):** from `frontend/` set `ADMIN_*` in `.env.local` then `npm run bootstrap:admin` (remove creds after).

## Environment variables (coverage)
- **Backend (`backend/.env`):** `PORT`, `NODE_ENV`, `CLIENT_URL`, `CLIENT_URLS` (exact comma-separated origins/CORS), `MONGODB_URI`, `MONGODB_DB_DEV`, `MONGODB_DB_PROD`, `BETTER_AUTH_URL` (issuer/JWKS base), `JWT_AUDIENCE`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `STRIPE_SECRET_KEY` (test/sandbox), `CRON_SECRET` (protects reconciliation cron), `GEMINI_API_KEY`, `GEMINI_MODEL`.
- **Frontend (`frontend/.env.local`):** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CONTACT_*` / social URLs, `MONGODB_URI`, `MONGODB_DB_DEV`, `MONGODB_DB_PROD`, `BETTER_AUTH_URL`, `CLIENT_URLS` (trusted origins), `BETTER_AUTH_SECRET`, `JWT_AUDIENCE`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_*` (bootstrap only).
- **SSLCommerz sandbox:** not implemented (payments use Stripe test mode). No SSLCommerz env vars required.

## Workflow (end-to-end)
Catalog/area (admin) → customer submits multi-item pickup request → admin approves & assigns operator (or rejects with reason) → operator schedules → collects (actual weights + proof) → confirms final fee (server-calculated, frozen prices) → customer pays (Stripe test checkout, verified) → operator records recycling per item → completes request. Notifications and dashboards update from real records.

## Tests / checks
Run from the package directory:
- **Backend:** `npm run lint` · `npm run typecheck` · `npm test` · `npm run build`
  - `npm test` runs `node --import tsx --test test/*.test.mjs`. DB-gated tests (replica set) are skipped unless the relevant env is set (`PAYMENT_TEST_MONGODB_URI`, `TRACKING_TEST_MONGODB_URI`, `ADMIN_REVIEW_TEST_MONGODB_URI`, `PICKUP_TEST_MONGODB_URI`). `backend/test/e2e-flow.test.mjs` covers the full catalog→completion flow + permission/edge cases on an isolated DB with sandboxed payments (skips without replica-set env). No production data.
- **Frontend:** `npm run lint` · `npm run typecheck` · `npm run build` (and `npm run test:auth` with `AUTH_TEST_MONGODB_URI` disposable replica set).

## Deployment (Vercel-compatible, two separate Vercel projects)

### Backend (Vercel project)
1. Import the repo in Vercel as a **separate project** with **Root Directory `backend/`**.
2. Vercel detects `backend/vercel.json` (routes requests to `api/index.ts`, Node runtime). Build locally with `npm run build` (`tsc`).
3. Set env vars: `NODE_ENV=production`, `MONGODB_URI` (Atlas replica set), `MONGODB_DB_PROD`/`MONGODB_DB_DEV`, `BETTER_AUTH_URL` = exact frontend origin, `JWT_AUDIENCE` (match frontend), `CLIENT_URL`/`CLIENT_URLS` = exact allowed origins (no wildcards), `CLOUDINARY_*`, `STRIPE_SECRET_KEY` (test `sk_test_...`), `CRON_SECRET` (long random), `GEMINI_API_KEY`/`GEMINI_MODEL`.
4. Confirm: `GET https://<backend>/api/health` -> `{"status":"ok"}`.

### Frontend (Vercel project)
1. Import the repo as a **separate project** with **Root Directory `frontend/`** (Next.js). Build: `npm run build`.
2. Set env vars: `NEXT_PUBLIC_API_URL` = backend origin, `BETTER_AUTH_URL` = exact frontend origin, `BETTER_AUTH_SECRET` (>=32 chars), `JWT_AUDIENCE` (match backend), `MONGODB_URI`/`MONGODB_DB_*`, `GOOGLE_CLIENT_ID/SECRET`, `CLIENT_URLS` (exact previews), contact/social `NEXT_PUBLIC_*`.
3. **Google OAuth:** register redirect `https://<frontend-host>/api/auth/callback/google` (and each approved preview).
4. **CORS/trusted origins:** backend `CLIENT_URL/CLIENT_URLS` must include the exact frontend/preview origins; frontend `CLIENT_URLS` mirrors Better Auth trusted origins.

### Stripe reconciliation (no webhooks; Vercel Hobby safe)
- No in-process `setInterval` scheduler (serverless-safe). Reconciliation endpoint: `GET /api/cron/reconcile-payments`.
- Auth: `Authorization: Bearer ${CRON_SECRET}`. Missing/invalid secret -> `401`. Runs bounded, idempotent `checkout.sweep({}, 25)` (safe to repeat/concurrent; atomic/idempotent payment updates).
- **External cron (required on Vercel Hobby, per-minute Vercel Cron not supported):** configure a cron service (e.g. cron-job.org) to call `GET https://<backend>/api/cron/reconcile-payments` every minute with header `Authorization: Bearer <CRON_SECRET>`. Do **not** add a per-minute Vercel Cron schedule.
- Verification remains server-side (Stripe is the source of truth): success redirect calls `/api/payments/verify`; payment history/details re-run reconciliation. Browser redirects are never trusted. Ownership/amount/currency checks and duplicate-payment prevention remain enforced.

### Post-deploy verification (run against deployed URLs)
- `GET /api/health` on backend.
- Auth: register/login, Google sign-in, session refresh, logout; confirm JWT-protected API calls succeed and 401s surface re-auth.
- Role dashboards (admin/operator/customer) load real data.
- Uploads (category/avatar/proof) via configured Cloudinary.
- Sandbox checkout (Stripe test card) + payment history/totals.
- AI chat response.
- Full pickup flow through to completion (or run `e2e-flow.test.mjs` against a disposable replica-set env).

## Screenshots
No screenshots are committed in this repository. Add captured images under `docs/screenshots/` and reference them here when available.

## Notes
- Secrets are ignored (`.env*` ignored, `.env.example` tracked). Do not commit real credentials.
- No Mongoose/Zod/TanStack/Multer/Sonner introduced; manual validation and native MongoDB driver used.

