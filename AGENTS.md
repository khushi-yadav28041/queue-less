# QueueLess — Engineering Rules (`AGENTS.md`)

These rules apply permanently across every task in this repository.

## 1. Product & Honesty
- **QueueLess** is a citizen-facing queue transparency prototype for public service centres.
- **Prototype, not an official government service.** Clearly label all simulated/seeded data as demo data (`DEMO / EXAMPLE STATE`, `DEMO HISTORICAL DATA`, `CONCEPTUAL INPUTS`).
- Never present simulated predictions as real measurements or guarantees.
- Never invent origin URLs or credentials. Do not display or log passwords, tokens, or secrets.

## 2. Stack & Runtime
- Next.js 16 App Router (Server Components by default; `'use client'` only for interactivity).
- React 19, TypeScript (`strict: true`).
- Tailwind CSS v4 via `@tailwindcss/postcss` only, `tw-animate-css`, `shadcn` (`base-nova`), `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `@vercel/analytics`.
- Database: `@libsql/client` (Turso in production; `file:database/queueless.sqlite` fallback in development only).
- Auth & validation: `bcryptjs` (cost 10), HMAC-SHA256 signed cookies, `zod`.
- Package manager: `pnpm`. Runtime: Node 24 (`engines` and `.node-version`).
- **Forbidden:** Python, Express, Flask, Prisma, any ORM, `better-sqlite3`, `localStorage` for app data (only `queueless_cookie_consent_v1`), committed `.sqlite` files, `html { scroll-behavior: smooth }`.

## 3. Database Rules
- Production requires `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (shared by Vercel and Render). Missing variables in production must throw a clear error — never fall back silently to a local file.
- Enforce foreign keys (`PRAGMA foreign_keys = ON`).
- Use parameterized `?` queries only. Wrap multi-step writes in transactions and retry on busy/unique conflicts.
- Schema creation, idempotent `ADD COLUMN` migrations, and seeding run **only** from CLI scripts (`db:setup`, `db:setup:cloud`, `db:refresh-demo`, `db:refresh-demo:cloud`) — never during build or request handling, and never wipe existing data.
- `db:refresh-demo` shifts only seeded demo rows to current dates in `APP_TIME_ZONE` (default `Asia/Kolkata`).

## 4. Security & API Rules
- Every route returns JSON and rejects non-JSON bodies on writes.
- Validate all inputs with `zod` and use explicit writable-field allowlists (never spread request bodies).
- Cookie `queueless_session`: `httpOnly`, `sameSite: 'lax'`, `path: '/'`, `secure` in production, 7 days (8 hours when Remember Me is off).
- `AUTH_SECRET` is required in production (checked at request time); dev fallback only.
- Check session **and** role server-side on every protected route; derive `user_id` strictly from the session.
- Never leak SQL errors, stack traces, file paths, or password hashes to clients.
- Security headers in `next.config.mjs`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Frame-Options: SAMEORIGIN`.

## 5. Design System & UX
- Palette: `--ink:#13283b`, `--muted:#65798b`, `--navy:#123957`, `--teal:#129d98`, `--cyan:#19b6c2`, `--line:#dfe9ed`, `--soft:#f5fafb`, `--cream:#fbfdfd`.
- Hero gradient `linear-gradient(120deg,#f1fafb 0%,#fbfdfd 55%,#eef8f8 100%)`, footer `#0d293f`, nav `#fbfdfdf2`, chips `#e9f7f6`/`#e7f7f6`, on dark text `#a9bdc8`, links `#66d2cd`.
- Amber is strictly for demo pills. No purple, terracotta, serif editorial styling, emoji icons, or decorative SVG blobs.
- Font: Inter only via `next/font/google` (`display: 'swap'`). Headings navy, tight tracking (`-0.05` to `-0.065em`). Informational copy never below 11px.
- Flexbox first; CSS grid only for true 2D layouts.
- Preserve `?service={service_id}` across internal links among `/services`, `/queue`, `/prediction`, `/recommendation`.
- `next/link` for internal navigation; no full reloads; no horizontal overflow at 360px.
- Accessibility: semantic landmarks, labelled controls, visible focus (`outline:3px solid #68d7d5; outline-offset:4px`), `aria-current`, `sr-only` text, reduced motion honored.
- `ScrollToTop` is the single scroll reset owner (on pathname changes only, no timers, no smooth scroll).
- `CookieConsent` uses only `queueless_cookie_consent_v1`; auto-opens only on `/` after mount with no saved record and no session dismissal; gates Vercel Analytics on Vercel runtime + analytics consent.
- CSS import order in `app/globals.css`: `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`, `./admin/admin.css`, `./auth.css`, then custom CSS.
- Live data pages must be dynamic (`export const dynamic = 'force-dynamic'`).
- Every data view provides loading, empty, and error-with-retry states without layout shift.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
