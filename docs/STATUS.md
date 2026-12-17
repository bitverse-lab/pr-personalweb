# Status

Verified: 2026-12-18 · branch `feat/keuangan` · commit `5d1b57a` (working tree: docs only)

Written for whoever picks this project up next, human or AI. Every number below comes from a
command run on the date above. Read `CLAUDE.md` for rules, then this file, then
`ROADMAP.md`.

## Current position

- **Product:** a personal website (public) plus a private workspace at `/me` for one owner,
  built from `personal-os-master-specification.pdf` (frozen, September 2026) and extended by
  the owner. Live at https://verindra.bitverse-company.site (Vercel `sin1`, Supabase
  `ap-southeast-1`), deployed from `main`.
- **Where work stands:** the V1 specification is built and shipped. Since 11 November the work
  has gone into **Keuangan** (money, `/me/money`), PR 1 of 3, on branch `feat/keuangan`
  (12 commits, **not merged to `main`, so not in production**).
- **Size:** 50,204 lines in `src/`, 300 `.tsx` files, 53 `page.tsx` routes, 47 database tables,
  23 Server Action files, 5 migrations, 139 commits, 38 local and remote branch entries.

## Verification (run 2026-12-18)

| Check | Result |
| --- | --- |
| `pnpm typecheck` | passes |
| `pnpm lint` | "No ESLint warnings or errors" |
| `pnpm test` | **364 tests passed in 53 files** |
| `pnpm build` | exit 0 (after deleting `.next`; no dev server was running) |
| `pnpm audit --prod` | **30 vulnerabilities** (3 critical, 12 high); see AUD-01 |
| `pnpm test:e2e` | **not run** (needs the live database) |
| Browser / visual check | **not done**; an agent cannot verify the UI visually |
| Backups restoring | **not verified** |

## What is built

See `FEATURES.md` for the per-feature matrix. In one line each:

- **Public:** Home, About, CV (with per-role PDFs), Projects, Articles, Contact, Privacy,
  plus `/proof`, `/match`, `/architecture`, Indonesian pages under `/id`, role links `/for/<role>`,
  RSS, sitemap, installable offline-reading PWA, dark theme.
- **Workspace `/me`:** Overview, Tasks, Calendar, Career, Health, Journal, Articles, Projects,
  Testimonials, Inbox, Media, Settings, global search, **Keuangan** (branch only).
- **Operations:** daily encrypted backups, a morning Telegram digest, CI (typecheck, lint,
  tests, Playwright), a `/proof` workflow that publishes test counts.

## Known problems, High first

| ID | Problem | Detail |
| --- | --- | --- |
| AUD-01 | Next 14.2.35 has 26 audit findings (only `next` is left; zod and others fixed) | `AUDIT-2026-12.md` |
| AUD-02 | The `userId` rule has only a static guard test, no two-user database test | `AUDIT-2026-12.md` |
| AUD-08 | Keuangan not on `main` | decide: merge or keep |
| AUD-09 | Docs had drifted | fixed by this set |

Medium and low items: AUD-03 … AUD-07, AUD-10, AUD-11.

## Blockers

None for continuing. Before merging Keuangan, check that the shared Supabase database has
migration `0004_finance_ledger` applied (not verified).

## Next steps

1. Decide Keuangan: merge PR 1, or finish PRs 2 and 3 first (ROADMAP R-03, R-07).
2. Bump `zod` to >=4.6.6 (AUD-03), then add the cross-user isolation test (R-02).
3. Plan the Next 15 upgrade (R-01).
4. Put real content in (profile, projects, articles). Seeds are waiting in `docs/seed untuk kamu isikan/`.
5. Rehearse a backup restore.

## What this document does not verify

The UI in a browser; end-to-end tests; live site contents; Supabase tier and pause state;
whether the live database has `0004` applied; GitHub Actions history; correctness of every
Health, Career and Money calculation beyond the unit tests that pass.

## Where things live

| Path | Contents |
| --- | --- |
| `personal-os-master-specification.pdf` | Frozen V1 specification |
| `CLAUDE.md` | Rules and gotchas for coding agents |
| `docs/FEATURES.md` | Feature matrix |
| `docs/ARCHITECTURE.md` | How the code is organised and why |
| `docs/DATA-MAP.md` | Tables and data rules |
| `docs/AUDIT-2026-12.md` | Findings |
| `docs/ROADMAP.md` | What is next |
| `docs/decisions/` | Decisions and spec deviations |
| `docs/superpowers/` | Design specs and plans for past work |
| `docs/HISTORY.md` | Frozen narrative up to 11 November 2026 (October audit, redesign) |
| `docs/BACKUP.md`, `REMINDERS.md`, `PROOF.md`, `REDESIGN-BRIEF.md` | Operations and design notes |
