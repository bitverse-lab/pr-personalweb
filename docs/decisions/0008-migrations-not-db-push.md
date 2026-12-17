# ADR-0008: Tracked migrations; `db:push` is not used on the shared database

- Status: accepted · Date: 2026-11-11
- Source: commit `49fd128`; `CLAUDE.md` gotcha 5

**Decision.** `0000_baseline` is the whole schema as of 2026-11-11; the Supabase database was
marked applied with `pnpm db:baseline`. From then on: `pnpm db:generate` then `pnpm db:migrate`.

**Consequences.** `package.json` still contains a `db:push` script (AUD-11). One Supabase project
serves both development and production, so a bad migration affects production.
