# Feature matrix

Verified: 2026-12-18 · branch `feat/keuangan` · commit `5d1b57a`

One row per feature. **Built** was checked by finding the route and code; **Tested** lists real
files (unit = `src/**/*.test.ts`, e2e = `e2e/*.spec.ts`, which was **not run** in this audit).
**Spec**: `match` = in the V1 PDF as written; `deviation` = built differently; `extra` = not in
the PDF; `deferred→built` = the PDF listed it under "Intentionally deferred" (§13) but it exists.
UI behaviour was not checked in a browser.

## Public site

| ID | Feature | Routes | Tables | Built | Tested | Spec | Audit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Home (hero, work, writing, testimonials) | `/`, `/id` | profile, project, article, testimonial | yes | e2e `home-hero`, `public-smoke`; unit `lib/data/*` | match | |
| F-02 | About | `/about`, `/id/about` | profile, experience, education, skill | yes | e2e `pages`, `i18n` | match | |
| F-03 | CV page and per-role PDFs | `/cv`, `/cv/download`, `/cv/download/[role]` | cv_file, media | yes | e2e `cv-files`; unit `roles.test` | match (+PDF files extra) | |
| F-04 | Projects list and case study | `/projects`, `/projects/[slug]` | project, project_link, project_media | yes | e2e `projects`; unit `projects/*.test` | match | |
| F-05 | Articles, RSS, TOC, prev/next | `/articles`, `/articles/[slug]`, `/feed.xml` | article, article_tag, tag | yes | e2e `articles`, `article-editor` | match | |
| F-06 | Contact form | `/contact` | contact_message | yes | unit `contact.test`; e2e `pages` | deferred→built (§13 "contact storage") | AUD-07 |
| F-07 | Privacy page | `/privacy` | none | yes | e2e `pages` | extra | |
| F-08 | Indonesian pages and content | `/id/*` | `translations` jsonb on profile, experience, education, project, article | yes | unit `i18n/*.test`; e2e `i18n*` | extra | |
| F-09 | `/proof` live engineering metrics | `/proof` | site_metric | yes | unit `lib/data/*` | extra | |
| F-10 | `/match` job-description matcher | `/match` | none (in browser) | yes | unit `match.test`; e2e `jd-match` | extra | |
| F-11 | `/architecture` request tracer | `/architecture`, `/api/trace` | none | yes | unit `architecture/nodes.test`; e2e `architecture` | extra | AUD-07 |
| F-12 | Live SQL console (PGlite) | home, `/api/snapshot` | public snapshot | yes | unit `sandbox/snapshot.test`, `data/console.test`; e2e `live-console` | extra | |
| F-13 | Role links | `/for/[role]` | none | yes | unit `roles.test`; e2e `role-links` | extra | |
| F-14 | PWA offline reading, dark theme | `/offline`, `public/sw.js` | none | yes | e2e `pwa`, `accessibility`; unit `theme.test` | extra | |
| F-15 | Login (Google, owner only) | `/login`, `/api/auth/*` | user, account, session | yes | unit `env.test`; e2e `public-smoke` (redirect) | match | |
| F-16 | Sitemap, robots, JSON-LD | `/sitemap.xml`, `/robots.txt` | none | yes | e2e `public-smoke` | match | |

## Workspace `/me`

| ID | Feature | Routes | Tables | Built | Tested | Spec | Audit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-20 | Overview, quick capture, setup checklist | `/me` | reads many | yes | unit `setup-service.test` | match | AUD-06 |
| F-21 | Tasks (priority, tags, subtasks, kanban, recurrence) | `/me/tasks` | task, subtask | yes | unit `tasks/dates`, `tasks/recurrence`; e2e `tasks` | match; recurrence is deferred→built | AUD-06 |
| F-22 | Calendar (month/week/day, drag, recurrence, holidays) | `/me/calendar` | calendar_event | yes | unit `calendar/*.test` (5 files); e2e `calendar` | match; recurrence deferred→built | AUD-06 |
| F-23 | Career pipeline and application workspace | `/me/career`, `/me/career/applications`, `/…/[id]` | company, application, application_status_history, application_timeline_event, application_contact, interview, application_document | yes | unit `career/insights.test`; e2e `career`, `career-scrubber` | match | AUD-06 |
| F-24 | Health: weight, nutrition, water | `/me/health`, `/weight`, `/nutrition` | weight_entry, food, meal, meal_item, water_entry, health_profile | yes | unit `health/calc.test`; e2e `health` | match | AUD-06 |
| F-25 | Health: workouts, routines, exercises, body, goals | `/me/health/workouts`, `/body`, `/goals` | workout, workout_set, routine, routine_exercise, exercise, body_measurement | yes | unit `health/workout-meta.test` | deviation: spec had one `exercise_entries` table | AUD-06 |
| F-26 | Journal | `/me/journal`, `/[id]` | journal_entry | yes | unit `content/richtext.test` | match | AUD-06 |
| F-27 | Article editor (Tiptap, autosave) | `/me/articles`, `/[id]` | article, tag, article_tag | yes | e2e `article-editor`, `rich-editor` | match | |
| F-28 | Project editor and gallery | `/me/projects`, `/[id]` | project, project_link, project_media | yes | unit `projects/*.test` | match; gallery branch `feat/project-gallery` unmerged | |
| F-29 | Testimonials | `/me/testimonials` | testimonial | yes | unit `testimonials.test`, `data/testimonials.test` | extra | |
| F-30 | Inbox | `/me/inbox` | contact_message | yes | unit `contact.test`, `pagination.test` | extra | AUD-05 |
| F-31 | Media library and uploads | `/me/media` | media | yes | unit `media/rules.test` | match | AUD-05 |
| F-32 | Settings: profile and CV, account, data export | `/me/settings/*`, `/me/settings/data/export` | profile, social_link, experience, education, skill, profile_highlight, cv_file | yes | unit `profile/*.test`, `export-service.test` | match | |
| F-33 | Global search (Ctrl/Cmd K) | palette | reads many | yes | none | deferred→built (§13) | AUD-06 |
| F-34 | **Keuangan** (accounts, pockets, ledger, move, adjust, history, export) | `/me/money`, `/pockets`, `/transactions` | finance_account, finance_pocket, finance_category, finance_txn | **PR 1 only; branch `feat/keuangan`** | unit `money/amount`, `money/schema`, `finance-service.test`; e2e `money` | **deviation** (not in spec; ADR-0001) | AUD-08 |
| F-35 | Keuangan PR 2 and 3: "Bagi gaji", targets, recurring bills, summary, Overview card | | finance_plan, finance_bill (designed, not built) | **no** | | deviation | R-07 |

## Cross-cutting

| ID | Feature | Where | Built | Tested | Notes |
| --- | --- | --- | --- | --- | --- |
| F-40 | Tenancy by `userId` | `src/server/repositories/` | yes | **none automated** | AUD-02 |
| F-41 | Rich text as validated JSON, never raw HTML | `features/content/richtext.ts` | yes | unit `richtext.test` | |
| F-42 | Public cache and graceful degradation | `src/lib/data/site-cache.ts` | yes | unit `site-cache.test` | |
| F-43 | Uploads: signed URL, re-read bytes, sniff type | `src/server/storage`, `features/media` | yes | unit `media/rules.test` | |
| F-44 | Demo data seed and clean | `scripts/seed/` | yes | e2e `admin-public-sync` | needs live DB |
| F-45 | Backups (daily, encrypted) | `.github/workflows/backup.yml`, `docs/BACKUP.md` | yes | restore **not verified** | |
| F-46 | Morning Telegram digest | `.github/workflows/reminders.yml` | yes | none | extra |
| F-47 | CI: typecheck, lint, test, Playwright | `.github/workflows/ci.yml` | yes | n/a | build not in CI by design |
| F-48 | Error handling: `ActionErrorWatcher`, error and loading files | `components/me` | yes | none | |

## What the spec asked for that does not exist

- Tailwind and shadcn/ui: replaced by Bootstrap 5 and two SCSS identities (ADR-0002).
- `experience_achievements`, `experience_skills`, `project_sections`, `project_skills`,
  `technologies`, `project_technologies`, `profile_skills`, `interview_contacts`, `exercise_entries`,
  `health_goals` tables: not present as such. Skills, technologies and achievements are stored
  inside the rows (JSON or text columns); `exercise_entries` became workouts; goals live on
  `health_profile`. These column details were not individually verified.
- Google Calendar sync: still deferred. The branch name `feat/calendar-gcal-polish` is about
  calendar polish; no Google Calendar API integration was found.
- Route groups are `(site)` and `me`, not `(public)` and `(auth)`; the login page is inside `(site)`.
