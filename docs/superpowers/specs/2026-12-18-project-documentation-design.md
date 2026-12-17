# Project documentation set — design

Date: 2026-12-18. Status: awaiting owner approval.

## Intent

The owner built this project without a PRD or masterplan. `docs/PROJECT-STATUS.md` was last
updated 11 November 2026 and does not cover later work (Keuangan, 139 commits, many
`feat/*` branches). The owner cannot track what is built, what deviates from
`personal-os-master-specification.pdf`, or what is planned.

Goal: one honest, current status document plus a small set of reference documents, so the
owner (or an AI agent) can run a deep analysis of the whole program at any later time and
resume development without re-discovering the project.

## Goals

- A status document whose every claim is backed by a command run or code read during this work.
- A feature matrix showing, per feature: built or not, tested or not, matches the spec or deviates.
- A candid audit: bugs, security, behaviour under load, untested risky code, what to delete.
- An open roadmap: what is pending, why, and in what order.
- Decisions and spec deviations recorded where a reader will find them.

## Non-goals

- No application code changes. Audit findings are reported, not fixed.
- No new tooling (no doc generators, no GSD-style workflow commands).
- No ADR per small change; ADRs only for decisions that are non-obvious or deviate from the spec.

## Anti-goals (failure even if files exist)

- Claims copied from the old docs without checking the code.
- A status that says "done" without a `pnpm check` / `pnpm build` result behind it.
- Documents so large nobody updates them.

## Constraints

- English, matching existing docs. Each file carries its verification date and git commit.
- `CLAUDE.md` stays the short agent entry point; it links to the new set, not duplicates it.
- `docs/PROJECT-STATUS.md` is replaced by `docs/STATUS.md`; still-correct content moves to the file that fits it.
- Git: the owner commits. Nothing is committed by the agent.
- Reference projects (patterns only, nothing copied): `QUBIKAL` (`.gsd/STATE.md`, feature inventory in `PROJECT.md`)
  and `kubikal` (`docs/audit/BASELINE.md`, `RISK_REGISTER.md`, `core-system/feature-matrix.md`, `decisions/` ADRs).

## Approaches considered

| | Shape | Trade-off |
|---|---|---|
| A | One big status document | One place, but bloats and goes stale again |
| **B** | Small set with distinct roles, each dated and commit-stamped | More files, but each can be refreshed alone and read alone |
| C | B plus a script generating route/table inventories | Inventories never stale, but adds tooling nobody asked for |

Owner chose **B** (approved 2026-12-18). C can follow later if inventories keep going stale.

## Deliverables (all under `docs/`)

| File | Content | Pattern from |
|---|---|---|
| `STATUS.md` | Current position, real `pnpm check` and `pnpm build` results, blockers, next steps | QUBIKAL `.gsd/STATE.md` |
| `FEATURES.md` | Per feature: routes, tables, built / tested / spec-match | kubikal `feature-matrix.md` |
| `ARCHITECTURE.md` | Layers, `userId` rule, caching, public failure rules | kubikal `01-architecture` |
| `DATA-MAP.md` | Tables, relations, derived-vs-stored rules | kubikal `core-system-data-map.md` |
| `AUDIT-2026-12.md` | Findings with ID, likelihood, impact, mitigation, plain-English explanation | kubikal `BASELINE` + `RISK_REGISTER` |
| `ROADMAP.md` | Pending work, rationale, order | kubikal `06-roadmap` |
| `decisions/` | Short ADRs, incl. Keuangan and spec deviations | kubikal `docs/decisions/` |

## Order of work

1. Audit: run `pnpm check` and `pnpm build`, read code per domain, compare against the spec PDF. Findings feed everything below.
2. `STATUS.md`, `FEATURES.md`, `ARCHITECTURE.md`, `DATA-MAP.md`.
3. `ROADMAP.md`, `decisions/`, then update `CLAUDE.md` links and retire `PROJECT-STATUS.md`.

## Left to the builder (my calls, owner may override)

- Exact split of the old `PROJECT-STATUS.md` content between the new files.
- Which spec deviations are important enough for an ADR.
- Audit depth per domain; larger domains (Health, Money, Career) are sampled by risk, not line by line.
- If `pnpm build` needs the dev server stopped and `.next` deleted, that is done before building and reported.
