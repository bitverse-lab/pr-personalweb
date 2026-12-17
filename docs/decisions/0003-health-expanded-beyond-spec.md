# ADR-0003: Health is deeper than the spec

- Status: accepted · Date: unknown (before 2026-11-09)
- Source: `src/db/schema/health.ts`; the old status file (replaced by `STATUS.md`)

**Decision.** At the owner's request Health goes to the depth of a gym app: the spec's single
`exercise_entries` table became `workout` + `workout_set`, plus `exercise`, `routine`,
`routine_exercise`, `body_measurement`, `water_entry`. Metric units only. No external food or
exercise API; starter catalogues are seeded per user and editable.

**Consequences.** 12 health tables instead of the spec's 6. More logic to test (AUD-06).
