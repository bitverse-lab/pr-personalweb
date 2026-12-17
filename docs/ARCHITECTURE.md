# Architecture

Verified: 2026-12-18 · branch `feat/keuangan` · commit `5d1b57a`

How the code is organised and why. The rules themselves are in `CLAUDE.md`; this file says where
each rule lives in code and what was checked. Stack: Next.js 14.2.35 (App Router), TypeScript,
Drizzle 0.45 on postgres-js, Supabase Postgres, Zod 4, NextAuth v5 beta (Google), Bootstrap 5,
Tiptap, Recharts, FullCalendar, dnd-kit, Vitest, Playwright. Modular monolith; one deployable.

## Request flow

```
Read:   page (server component) → src/lib/data/*  (public)   → repository → DB
                                → server action / service (/me) → repository → DB

Write:  UI → Server Action → requireUserId() → Zod safeParse → service (transaction)
            → repository → DB → revalidatePath() → ActionResult<T>
```

`ActionResult<T>` is `{ ok: true, data } | { ok: false, error }`. Components never import the
database client (checked: only type imports of `@/db/schema/*` remain outside `src/server`).

## Layers and folders

| Folder | Job |
| --- | --- |
| `src/app/(site)/` | Public pages, Fronter SCSS, locale pages under `id/` |
| `src/app/me/` | Private workspace; own layout with the session check |
| `src/app/api/` | `auth`, `snapshot`, `trace` route handlers |
| `src/features/<domain>/` | `schema.ts` (Zod), `actions.ts` (Server Actions), pure helpers and their tests |
| `src/server/services/` | Business rules and transactions (16 domain services) |
| `src/server/repositories/` | The only code that queries tables (19 files); every query filters `userId` |
| `src/server/auth`, `storage`, `email` | Sign-in, Supabase Storage, contact notification |
| `src/db/schema/`, `src/db/migrations/` | Tables (12 files) and migrations `0000`–`0004` |
| `src/lib/data/` | Public read models (published, public-safe rows only) |
| `src/components/{shared,layout,me,…}` | UI; `shared/DialogShell`, `ConfirmDialog`, `EmptyState`, `PageSkeleton`; `me/WorkspaceError`, `MePageHeader` |
| `src/styles/legacy`, `src/styles/me` | The two stylesheets |
| `scripts/` | `backup`, `db`, `proof`, `reminders`, `seed` |
| `e2e/` | 25 Playwright specs |

## Rules and where they are enforced

| Rule | Enforced at | Verified 2026-12-18 |
| --- | --- | --- |
| Every query filters `userId` | `src/server/repositories/*` | yes, by script; one intentional exception (`site-metric`) |
| Every mutating action authenticates, validates, returns `ActionResult` | `src/features/**/*actions.ts` | yes, by script |
| `/me` needs a session | `src/middleware.ts` matcher `/me/:path*` **and** `src/app/me/layout.tsx` | yes |
| Only `OWNER_EMAIL` can sign in | `src/server/auth/config.ts:15` | yes |
| Aggregates are derived, never stored | services (weekly averages, macros, volume, balances = `sum(amount)`) | by design doc, not line-checked |
| Meal items snapshot nutrition | `meal_item` columns | by schema, not line-checked |
| Never render raw HTML | Tiptap JSON → own renderer; `validateDoc` | yes; three `dangerouslySetInnerHTML` uses, all constant or escaped |
| Uploads: server-chosen key, signed URL, re-read, sniff type, no SVG | `src/server/storage`, `features/media/rules.ts` | partly (unit tests pass; flow not run) |
| Env validated at startup, names only | `src/server/env.ts` | yes (`env.test`) |

## Two stylesheets that never load together

- Public site: purchased **Fronter** template SCSS (`src/styles/legacy`), loaded by `(site)/layout.tsx`.
- Workspace: **WorldNIC**-style identity rebuilt as tokens in `src/styles/me`, loaded only by
  `me/layout.tsx`, every rule under `.me-shell`; colours are CSS variables (`--me-*`, `--app-*`),
  chart colours come from `src/lib/chart-theme.ts`. Both sit on Bootstrap 5.
- Client-side navigation does not unload CSS, hence the `.me-shell` scoping and new-tab links
  between the two areas. Why: ADR-0002.

## Caching and failure behaviour (two opposite rules, on purpose)

- Public data is cached 5 minutes with `unstable_cache` tagged `SITE_TAG`
  (`src/lib/data/site-cache.ts`); any action that changes what visitors see must call
  `revalidateSiteData()`. The cache wraps the inside of `publicRead`, so a failure is never cached.
- **List pages degrade:** Home, `/projects`, `/articles` read through `publicRead()`; if the
  database is down the section is omitted and the page renders. `next build` therefore survives an outage.
- **Detail pages do not lie:** `/articles/[slug]`, `/projects/[slug]` do not swallow errors:
  `null` means 404, an outage is a server error, so search engines do not drop real articles.
- In `/me`, `ActionErrorWatcher` catches Server Actions that throw instead of returning `{ ok:false }`.
- Why: ADR-0004.

## Auth

NextAuth v5 with Google, **JWT sessions** (Edge middleware cannot reach Postgres). One owner:
`OWNER_EMAIL`. `requireUserId()` reads the session and throws when absent.

## Time

Health and Keuangan use `todayInUserTz()` and a `tz` cookie (default `Asia/Jakarta`).
Tasks and Calendar use UTC. Do not mix them (ADR-0006). Repeating calendar events expand in
the server timezone on the Overview (`me/page.tsx:103`, a known shortcut).

## Deployment and operations

Vercel Hobby, region `sin1`; domain via CNAME at Hostinger; merge to `main` deploys (must be a
**Production** deployment). Supabase pooler split: `DIRECT_URL` (Session pooler) for drizzle-kit,
`DATABASE_URL` (transaction pooler, `prepare: false`) at runtime. Daily encrypted backups
(`docs/BACKUP.md`), morning digest (`docs/REMINDERS.md`), `/proof` metrics workflow
(`docs/PROOF.md`). Optional Dockerfile lives on unmerged branch `feat/docker`.
CI (`ci.yml`) runs typecheck, lint, test and Playwright; `pnpm build` is not in CI because
prerendering needs a database.

## Known sharp edges

- Dev server must be port 3001 (`AUTH_URL`, OAuth redirect). Stale `.next` breaks every page.
- `next/og` crashes on Windows; OG images are static files.
- Supabase free tier pauses after about a week idle (`tenant/user postgres.<ref> not found`).
- Public image deletes can linger up to an hour on the CDN.
- Next 14 has open advisories (AUD-01); the image optimizer is disabled on purpose.
