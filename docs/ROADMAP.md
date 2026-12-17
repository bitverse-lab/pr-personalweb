# Roadmap

Verified: 2026-12-18 · branch `feat/keuangan` · commit `5d1b57a`

What is pending, why, and in what order. Nothing here is scheduled or promised; sizes are
rough: **S** under a day, **M** a few days, **L** more than a week. Sources are audit findings
(`AUDIT-2026-12.md`), the Keuangan design, the old status file, `REMINDERS.md` and the owner's seed files.

## Order of work

### 1. Safety and rule enforcement

| ID | What | Why | Size | Depends on | Source |
| --- | --- | --- | --- | --- | --- |
| R-00 | Bump `zod` to >=4.6.6, run `pnpm check` | Known memory-exhaustion advisory on every form | S | none | AUD-03 |
| R-02 | Integration tests on a throwaway Postgres: two users, each repository returns nothing for the other; then the multi-row transactions (career status change, interview + calendar event, meal with items, Keuangan transfer) | The `userId` rule has no automated test; 13 services have none | M | none | AUD-02, AUD-06 |
| R-04 | Content-Security-Policy, report-only first, then enforced | No CSP today | S–M | none | AUD-04 |
| R-01 | Upgrade Next 14.2.35 to 15.5.x (and React 19); check Tiptap, FullCalendar, Recharts, dnd-kit, NextAuth beta | 30 audit findings, mostly Next DoS | L | R-02 as a safety net | AUD-01, ADR-0009 |

### 2. Finish or decide what is half done

| ID | What | Why | Size | Depends on | Source |
| --- | --- | --- | --- | --- | --- |
| R-03 | Decide Keuangan PR 1: confirm migration `0004` state on Supabase, then merge `feat/keuangan` to `main` | Built and tested but not in production | S | owner decision | AUD-08 |
| R-07 | Keuangan PR 2 and 3: "Bagi gaji" plans, pocket targets, recurring bills, summary tab, Overview card (`finance_plan`, `finance_bill`) | Designed, not built | L | R-03 | Keuangan design |
| R-14 | Merge or drop `feat/docker` (2 commits) and `feat/project-gallery` (1 commit) | Unmerged work sits on local branches | S | owner decision | AUD-08 |
| R-05 | Put real content in: profile and CV, photo, projects, articles in both languages; seed notes are in `docs/seed untuk kamu isikan/` | The public site shows placeholders until a name is saved | M (owner work) | none | old status §7.2 |

### 3. Quality gaps

| ID | What | Why | Size | Depends on | Source |
| --- | --- | --- | --- | --- | --- |
| R-09 | Manual browser round on desktop and phone: every `/me` page, every dialog, contact form, the "newer article" link | Never done after the dialog migration; the newer-article link was never confirmed | M | none | old status §6.1, 6.2 |
| R-10 | Rehearse a backup restore in an isolated environment | Backups exist, restore is not proven | M | none | old status §7.6, `docs/BACKUP.md` |
| R-12 | Authenticated e2e with a safe test identity and data strategy | e2e needs the live database; mutation flows untested in CI | L | R-02 | old status §7.6 |
| R-08 | Choose an error-monitoring provider after reviewing its data and retention settings | No external monitoring; logs are intentionally privacy-sanitized | M | none | old status §6.5 |
| R-06 | Limits and cursor paging for Inbox, Media, Money history, Health logs | Lists load all rows | M | when any list passes ~1,000 rows | AUD-05 |
| R-15 | Screen-reader and keyboard audit | Automated axe runs exist; manual does not | M | none | old status §6.5 |

### 4. Housekeeping

| ID | What | Size | Source |
| --- | --- | --- | --- |
| R-11 | Delete 15 merged local branches; diff and remove the duplicate seed file; retire `docs/jira-backlog.csv` and `build_jira_csv.py` after copying anything wanted here; decide whether to keep the `db:push` script; check the three `.tsx` files with hex colours | S | AUD-10, AUD-11 |
| R-13 | Unify timezone handling between Tasks/Calendar and Health/Keuangan, only if it starts to hurt | M | ADR-0006 |

## Dropped on purpose

- Redesign ideas 3 (ML demos) and 5 (postmortem): dropped by the owner on 2026-11-11 (`docs/REDESIGN-BRIEF.md`).
- Google Calendar sync: still listed as deferred by the spec; not planned.
- "Adopt tracked migrations", "deploy to Vercel", "settle the branches", "confirm CI is green":
  done in November 2026 (see ADR-0008 and `STATUS.md`).

## Not on the roadmap, but worth knowing

- Supabase free tier pauses after about a week idle. If the site shows database errors after a
  quiet week, resume the project in the Supabase dashboard first.
- One Supabase project serves local development and production, so test migrations on a copy first.
