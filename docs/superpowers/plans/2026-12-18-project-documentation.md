# Project Documentation Set Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stale `docs/PROJECT-STATUS.md` with an honest, verified documentation set (status, features, architecture, data map, audit, roadmap, ADRs).

**Architecture:** Facts first, prose second. Task 1 collects raw evidence (command output, inventories) into a scratch file. Every later document cites that evidence or a `file:line`; nothing is copied from old docs unchecked. No application code changes.

**Tech Stack:** Markdown only. Commands: `pnpm check`, `pnpm build`, `git`, ripgrep (Grep tool).

**Spec:** `docs/superpowers/specs/2026-12-18-project-documentation-design.md`

## Global Constraints

- English. Files under `docs/`. No application code is modified; audit findings are reported, not fixed.
- Every new file starts with `Verified: 2026-12-18 · branch feat/keuangan · commit <short sha> (working tree has uncommitted docs only)`.
- Every claim of "works", "passes", "tested" cites a command run in Task 1 or a test file path. If not verified, write `UNVERIFIED`.
- Nobody commits except the owner (`CLAUDE.md` global rule). No step runs `git commit` or `git push`.
- Before `pnpm build`: stop any dev server **you started**, delete `.next` (CLAUDE.md gotcha 2). Never run build with a dev server up.
- IDs: features `F-NN`, audit findings `AUD-NN`, decisions `ADR-NNNN` (4 digits, files `docs/decisions/NNNN-<slug>.md`).
- Audit finding fields: ID, area, plain-English description, likelihood (Low/Med/High), impact (Low/Med/High), evidence (`file:line` or command), suggested fix. Same register shape as kubikal `RISK_REGISTER.md`.
- Retire `docs/PROJECT-STATUS.md` only after every still-true fact in it has a home (Task 8).
- Evidence scratch file: `C:\Users\LENOVO\AppData\Local\Temp\claude\s\437716029727\scratchpad\evidence.md`.

## Review Focus

- Old doc says "pnpm check passes (151 unit tests)" but `CLAUDE.md` says 67 tests: the real number comes from Task 1, and both stale figures must be corrected, not repeated.
- A repository query missing a `userId` filter: breaks the single non-negotiable rule. Task 3 greps every repository, not a sample.
- A mutating Server Action without `requireUserId()` first or without `safeParse`.
- Public detail pages (`/articles/[slug]`, `/projects/[slug]`) swallowing DB errors would violate the documented failure rule.
- Docs that describe the Keuangan feature as spec-compliant when it is a recorded deviation.

---

### Task 1: Collect facts

**Files:**
- Create (scratch, not in repo): `C:\Users\LENOVO\AppData\Local\Temp\claude\s\437716029727\scratchpad\evidence.md`

**Interfaces:**
- Produces: sections `## check`, `## build`, `## routes`, `## tables`, `## actions`, `## tests`, `## branches`, `## size`, `## stampsha` in the evidence file. Later tasks cite these by section name.

- [ ] **Step 1: Record the commit stamp.** Run `git rev-parse --short HEAD` and `git status --short`. Save under `## stampsha`.
- [ ] **Step 2: Run `pnpm check`.** Save the full pass/fail summary (typecheck, lint, vitest file and test counts) under `## check`. Expected: exit 0; if not, keep the exact failing output — it becomes a finding.
- [ ] **Step 3: Run `pnpm build`.** First confirm no dev server is running on 3001 (`netstat -ano | findstr :3001`); if one exists that you did not start, stop and ask the owner. Delete `.next`, then build. Save route table and exit code under `## build`.
- [ ] **Step 4: Inventory routes.** Glob `src/app/**/page.tsx`, `route.ts`, `loading.tsx`, `error.tsx`. Save lists under `## routes`; count public (`(site)`) vs `/me`.
- [ ] **Step 5: Inventory tables.** Grep `pgTable(` in `src/db/schema/*.ts`; list table name, file. Save under `## tables`. List `drizzle/` migration files.
- [ ] **Step 6: Inventory actions and tests.** Grep `"use server"` files under `src/features/**/actions.ts`; list exported action names per domain under `## actions`. Glob `**/*.test.ts(x)` and `e2e/**`; save per-domain counts under `## tests`.
- [ ] **Step 7: Branches and size.** `git branch -a`, `git log --oneline | wc -l`, which `feat/*` branches are merged into `main` (`git branch --merged main`). Line counts of `src/`. Save under `## branches` and `## size`.
- [ ] **Step 8: Verify.** Evidence file has all nine sections and none is empty.

### Task 2: Compare against the specification

**Files:**
- Create (scratch): append `## spec-gap` to the evidence file.
- Read: `personal-os-master-specification.pdf` (Read tool, `pages` in chunks of ≤20), `docs/PROJECT-STATUS.md`, `docs/jira-backlog.csv`.

**Interfaces:**
- Consumes: `## routes`, `## tables`, `## actions` from Task 1.
- Produces: `## spec-gap`: a table `spec item | built? | evidence | deviation note`. Task 4 (FEATURES) and Task 7 (ADRs) read it.

- [ ] **Step 1: Extract the spec's feature list** (public pages, each `/me` area, data rules) into a numbered list.
- [ ] **Step 2: For each item**, mark `built | partial | missing | extra (not in spec)` with a route or file citation from Task 1.
- [ ] **Step 3: Cross-check `PROJECT-STATUS.md` claims** against Task 1. List every statement that is now false or unverifiable under `## stale-claims`.
- [ ] **Step 4: Verify.** Every spec item has a row; every row has evidence or `UNVERIFIED`.

### Task 3: Audit

**Files:**
- Create: `docs/AUDIT-2026-12.md`

**Interfaces:**
- Consumes: Task 1 evidence, Task 2 `## spec-gap`.
- Produces: findings `AUD-01…`, referenced by `ROADMAP.md` (Task 6) and `STATUS.md` (Task 6).

Audit passes, each with the exact check:

- [ ] **Step 1: Tenancy rule.** For every file in `src/server/repositories/`, list each exported query and whether it filters on `userId`. Grep for `.from(`/`db.select`/`db.update`/`db.delete` outside repositories. Every miss is a High-impact finding.
- [ ] **Step 2: Action rule.** For every exported action in `src/features/**/actions.ts`: `requireUserId()` called before any work; input passes through `safeParse`; returns `ActionResult<T>`. List violations.
- [ ] **Step 3: Public-read rule.** Confirm list pages use `publicRead()` and detail pages `/articles/[slug]`, `/projects/[slug]` do not. Confirm `revalidateSiteData()` is called by every action that changes public content.
- [ ] **Step 4: Security.** Check: `src/middleware.ts` guards `/me/:path*`; `OWNER_EMAIL` sign-in gate in `src/server/auth`; upload path (`sniffMime`, SVG refused); no raw-HTML rendering (grep `dangerouslySetInnerHTML`); no hex in `.tsx` (grep `#[0-9a-fA-F]{3,6}` in `src/**/*.tsx`, excluding `global-error.tsx`); secrets not in repo; `rate-limit.ts` coverage on public forms; `pnpm audit` output (known Next 14 advisories).
- [ ] **Step 5: Reliability and load.** Unbounded queries (no `limit`), N+1 patterns in services, transactions around multi-row writes, cache behaviour under DB outage, Supabase pause symptom handling.
- [ ] **Step 6: Test gaps.** From Task 1 `## tests`: services/actions with money, dates, or auth logic and no test. Tz handling: Health vs Tasks/Calendar UTC mixing (CLAUDE.md convention).
- [ ] **Step 7: Delete/merge candidates.** Unused exports, dead routes, `sandbox`/`match` features (check they are intended), root clutter (`e2e-list.txt`, `vitest.json`, `test-results`, template folders), stale branches.
- [ ] **Step 8: Write `docs/AUDIT-2026-12.md`.** Sections: Summary (counts by impact), Method and what was NOT checked, Findings table (fields in Global Constraints), Delete/merge candidates. Plain English per finding.
- [ ] **Step 9: Verify.** Every finding has evidence; "not checked" list is present; counts in Summary equal rows in the table.

### Task 4: FEATURES.md

**Files:**
- Create: `docs/FEATURES.md`

**Interfaces:**
- Consumes: Task 1 routes/tables/actions/tests, Task 2 `## spec-gap`, Task 3 finding IDs.

- [ ] **Step 1: Write the matrix.** One row per feature (`F-01…`): public pages (7), each `/me` area (12), cross-cutting (auth, uploads, search, backup, deploy). Columns: ID, feature, routes, tables, built (`yes|partial|no`), tested (`unit|e2e|none`, with file paths), spec (`match|deviation|extra`), audit IDs, notes.
- [ ] **Step 2: Verify.** Every route from Task 1 `## routes` appears in exactly one row (script-free: Grep each route dir name in the file). Every "tested" cell names a real file (Glob it).

### Task 5: ARCHITECTURE.md and DATA-MAP.md

**Files:**
- Create: `docs/ARCHITECTURE.md`, `docs/DATA-MAP.md`

**Interfaces:**
- Consumes: Task 1 `## tables`, Task 3 findings.

- [ ] **Step 1: ARCHITECTURE.md.** Request flow diagram (UI → action → `requireUserId` → `safeParse` → service → repository → DB), layers and folder map, the two stylesheets and why, caching and `SITE_TAG`, the two opposite failure rules, auth, uploads, deployment (Vercel `sin1`, Supabase, backup workflow). Cite the file implementing each rule. Fix any claim from `CLAUDE.md` that Task 1/3 showed false.
- [ ] **Step 2: DATA-MAP.md.** Per schema file: tables, key columns, relations, which are public-readable, which are derived-never-stored aggregates, meal-item snapshot rule, migration status (`0000_baseline` + later).
- [ ] **Step 3: Verify.** Every table from Task 1 `## tables` appears in DATA-MAP; every cited `file:line` exists (Read a sample of ten).

### Task 6: STATUS.md and ROADMAP.md

**Files:**
- Create: `docs/STATUS.md`, `docs/ROADMAP.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: STATUS.md.** Sections: Current position (branch, last merged work, Keuangan state); Verification (exact `pnpm check` and `pnpm build` results from Task 1, including test counts); What is built (link `FEATURES.md`); Known problems (AUD IDs, High first); Blockers; Next steps (top 5); What this document does NOT verify (e.g. no visual UI verification by agent, e2e not run unless Task 1 ran it).
- [ ] **Step 2: ROADMAP.md.** Pending items from old `PROJECT-STATUS.md` §6–7, `docs/REMINDERS.md`, `jira-backlog.csv`, and audit fixes. Each item: ID, what, why, size (S/M/L), depends on, source. Order: security/data-rule fixes, then spec gaps, then upgrades (Next 15), then new features. Mark items dropped from old docs with the reason.
- [ ] **Step 3: Verify.** Every High audit finding appears in STATUS Known problems and in ROADMAP; no item without a source.

### Task 7: ADRs

**Files:**
- Create: `docs/decisions/0001-…md` and following; `docs/decisions/README.md` (index).

**Interfaces:**
- Consumes: Task 2 deviations, `docs/superpowers/specs/*`.

- [ ] **Step 1: Select decisions.** Candidates: Keuangan as deviation from spec; two stylesheets; no `next/og`; `publicRead` vs detail-page rule; Supabase pooler split (`DIRECT_URL`/`DATABASE_URL`); migrations over `db:push`; Next 14 pinned; one-owner auth. Keep only those that are non-obvious or deviate from the spec.
- [ ] **Step 2: Write each ADR** with fixed headings: Status, Date, Context, Decision, Consequences, Source (commit or doc). Max ~40 lines each. Dates come from `git log` or the source doc, never invented; if unknown write `date unknown`.
- [ ] **Step 3: Verify.** Index lists every file; every Source resolves (commit exists via `git cat-file -t`, or file exists).

### Task 8: Wire up and final verification

**Files:**
- Modify: `CLAUDE.md` (the "See `docs/PROJECT-STATUS.md`" line and the scale line).
- Delete: `docs/PROJECT-STATUS.md` (only after Step 1).

- [ ] **Step 1: Migration check.** For each still-true fact in `docs/PROJECT-STATUS.md` (from Task 2 `## stale-claims` inverse), confirm it is present in a new file (Grep a distinctive phrase). Anything left over goes into the right file or is dropped with a one-line reason in the final report.
- [ ] **Step 2: Update `CLAUDE.md`.** Replace the pointer with a short list linking `docs/STATUS.md`, `FEATURES.md`, `ARCHITECTURE.md`, `DATA-MAP.md`, `AUDIT-2026-12.md`, `ROADMAP.md`, `decisions/`. Correct the "Scale" line using Task 1 numbers. Search the repo for other links to `PROJECT-STATUS.md` (Grep) and fix them.
- [ ] **Step 3: Delete `docs/PROJECT-STATUS.md`** after Step 1 passes.
- [ ] **Step 4: Final checks.** Grep each new file for `UNVERIFIED` and `TBD`; each must be intentional and listed in STATUS "does NOT verify". Grep for broken relative links among the new docs. Confirm `git status` shows only files under `docs/` plus `CLAUDE.md`. Re-run `pnpm check` once to prove no code was touched; the result must equal Task 1.
- [ ] **Step 5: Hand over.** Report to the owner: files created, top 5 audit findings, anything unverified. The owner commits.
