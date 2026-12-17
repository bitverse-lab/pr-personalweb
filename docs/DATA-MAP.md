# Data map

Verified: 2026-12-18 · branch `feat/keuangan` · commit `5d1b57a`

47 tables in 12 files under `src/db/schema/` (from `pgTable(` in the source). Migrations in
`src/db/migrations/`: `0000_baseline`, `0001_cv_files`, `0002_calendar_recurrence`,
`0003_career_excitement_followup`, `0004_finance_ledger`. Whether `0004` is applied on the shared
Supabase database was **not verified**.

Ownership: private root tables carry `user_id`; child tables derive ownership through their
parent. Public readers (`src/lib/data/*`) return only published rows.

## Tables by file

| File | Tables | Visibility |
| --- | --- | --- |
| `auth.ts` | user, account, session | private |
| `profiles.ts` | profile, cv_file, social_link, experience, education, profile_highlight, skill | public (selected fields) |
| `projects.ts` | project, project_link, project_media | public when published |
| `content.ts` | article, tag, article_tag, journal_entry | article public when published; **journal private** |
| `career.ts` | company, application, application_status_history, application_timeline_event, application_contact, interview | private |
| `productivity.ts` | task, subtask, calendar_event | private |
| `health.ts` | health_profile, weight_entry, body_measurement, food, meal, meal_item, water_entry, exercise, routine, routine_exercise, workout, workout_set | private, highly sensitive |
| `finance.ts` | finance_account, finance_pocket, finance_category, finance_txn | private (branch `feat/keuangan`) |
| `media.ts` | media, application_document | files private by default; public images only when referenced by public content |
| `testimonials.ts` | testimonial | public when published |
| `contact.ts` | contact_message | private (inbox) |
| `site.ts` | site_metric | public engineering metrics; **no `userId`**, by design |

## Rules that shape the data

- **Derived, never stored:** weekly and monthly weight averages, macro totals, training volume,
  personal records, streaks, career counts, and Keuangan balances (`sum(amount)` over `finance_txn`).
- **Snapshots:** `meal_item` stores nutrition at log time, so editing a food never rewrites history.
- **Keuangan ledger:** a transfer is two `finance_txn` rows sharing `transfer_id`; amounts are
  signed integers; archived pockets keep their history frozen. Designed but not built:
  `finance_plan`, `finance_bill` (`docs/superpowers/specs/2026-12-11-keuangan-design.md`).
- **Translations:** profile, experience, education, project and article rows have one
  `translations` jsonb column (`{ "id": { … } }`); a form that omits it leaves it untouched.
- **Rich text:** stored as validated Tiptap JSON (`features/content/richtext.ts`).
- **Atomic multi-row writes** (services own transactions): application status change (status +
  history + timeline event), interview (interview + calendar event + timeline), meal with items,
  Keuangan transfer.
- **Soft delete and Undo:** several lists restore a deleted row (`restoreTask`, `restoreTxns`,
  `restoreProject`, `restoreMessage`, `restoreTestimonial`); exact column used per table was not verified.

## Differences from the spec's ERD

See `FEATURES.md` ("What the spec asked for that does not exist"). Primary-key and timestamp
conventions in the spec (UUID keys, `TIMESTAMPTZ`) were not checked per table.
