# QueueLess

QueueLess is a citizen-facing queue transparency **prototype** for public service centres. It lets citizens browse services, inspect live queue snapshots, create an account and join a queue, view wait-time estimates with confidence and min–max ranges, and find calmer 30-minute visit windows inside operating hours. Staff and admins manage queues, counters, and services from a separate role-protected workspace.

> **Disclaimer:** QueueLess is a prototype, **not an official government service**. All seeded queues, historical wait records, and prediction figures are simulated demo data and are labelled clearly across the interface (`DEMO / EXAMPLE STATE`, `DEMO HISTORICAL DATA`, `CONCEPTUAL INPUTS`).

---

## Origin

- Originally built with **v0 by Vercel** and rebuilt from scratch in Google Antigravity.
- v0 project URL: _Not provided yet_ (`{{V0_PROJECT_URL}}`)
- Original live site URL: _Not provided yet_ (`{{V0_LIVE_URL}}`)

---

## Tech Stack

- **Framework:** Next.js 16 (`16.5.1`, App Router, Turbopack)
- **UI:** React 19 (`19.3.1`), TypeScript (`5.9.3`, strict), Tailwind CSS v4 (`4.3.5` via `@tailwindcss/postcss`), `tw-animate-css` (`1.4.0`), `shadcn` (`4.24.1`, `base-nova`), `@base-ui/react` (`1.9.0`), `lucide-react` (`1.89.0`), Inter via `next/font/google`
- **Database:** `@libsql/client` (`0.18.0`) — Turso via `@libsql/client/web` in production; local SQLite (`file:database/queueless.sqlite`) fallback in development only (with automatic built-in `node:sqlite` fallback on Windows hosts missing MSVC runtime DLLs)
- **Auth & Validation:** `bcryptjs` (`3.0.3`, cost 10), HMAC-SHA256 signed HTTP-only cookies, `zod` (`4.6.7`)
- **Analytics:** `@vercel/analytics` (`2.0.1`), mounted only on Vercel **and** after explicit analytics consent
- **Runtime:** Node 24 (`engines` and `.node-version`), `pnpm` (`10.34.10`)

---

## Environment Variables

Copy `.env.example` to `.env.local` (or `.env.cloud` for cloud DB scripts). Never commit `.env*` files other than `.env.example`.

| Variable | Purpose | Required in Production |
|---|---|---|
| `TURSO_DATABASE_URL` | Shared Turso libSQL database URL (`libsql://...` or `https://...`) | **Yes** |
| `TURSO_AUTH_TOKEN` | Turso database auth token | **Yes** |
| `AUTH_SECRET` | Secret used to HMAC-SHA256 sign `queueless_session` cookies | **Yes** |
| `APP_TIME_ZONE` | Office time zone for "today" & operating hours (default `Asia/Kolkata`) | Optional |
| `APP_URL` | Public origin URL used for `metadataBase` | Optional |
| `SEED_ADMIN_PASSWORD` | Password used by `db:setup` to seed `admin@queueless.demo` (skipped if unset) | Script only |
| `SEED_STAFF_PASSWORD` | Password used by `db:setup` to seed `staff@queueless.demo` (skipped if unset) | Script only |

---

## Local Setup

```bash
corepack enable
pnpm install
cp .env.example .env.local
pnpm db:setup
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

To shift only seeded demo queue and history timestamps forward to the current date (never touching real citizen rows):

```bash
pnpm db:refresh-demo
```

---

## Database Commands

All schema creation, idempotent `ADD COLUMN` migrations, and seeding run **only** from CLI scripts — never during `next build` or request handling, and never wiping existing data.

| Command | Target |
|---|---|
| `pnpm db:setup` | Local dev SQLite (`file:database/queueless.sqlite`) or `TURSO_*` from `.env.local` |
| `pnpm db:setup:cloud` | Turso database configured in `.env.cloud` |
| `pnpm db:refresh-demo` | Refresh seeded demo row dates locally |
| `pnpm db:refresh-demo:cloud` | Refresh seeded demo row dates on Turso (`.env.cloud`) |

---

## Turso Setup (Shared by Vercel & Render)

1. Create a database in [Turso](https://turso.tech/) and generate an auth token.
2. Put `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (plus `SEED_ADMIN_PASSWORD` and `SEED_STAFF_PASSWORD` if desired) into `.env.cloud` (git-ignored).
3. Run:
   ```bash
   pnpm db:setup:cloud
   ```
4. Configure the same `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `AUTH_SECRET` values in **both** Vercel and Render so accounts and queues are shared across both deployments.

---

## Deploying to Vercel

1. Import this GitHub repository into Vercel as a standard Next.js project.
2. Set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `APP_TIME_ZONE` (`Asia/Kolkata`), and `APP_URL`.
3. Deploy. No extra `vercel.json` is required.

---

## Deploying to Render

This repository includes [render.yaml](render.yaml) configured for one free Node 24 web service:

- **Build command:** `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build`
- **Start command:** `pnpm start`
- **Health check path:** `/api/health` (returns `{ ok: true }` without querying the database)

1. Create a Blueprint from this repo in Render.
2. Fill in the `sync: false` secrets: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `APP_URL` (and optional `SEED_*` values only if running setup manually).
3. **Free-tier sleep note:** Render's free web service spins down after inactivity and takes ~30–60 seconds to wake on the first request. Use the same Turso database and `AUTH_SECRET` as Vercel so accounts created on Vercel can sign in seamlessly on Render.
