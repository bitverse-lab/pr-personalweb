# ADR-0004: Public list pages degrade; public detail pages do not lie

- Status: accepted · Date: 2026-10-22
- Source: commit `07377b8`; `src/lib/data/site-cache.ts`; `CLAUDE.md` "Failure behaviour"

**Context.** An unreachable database used to return 500 for the whole site and fail `next build`.

**Decision.** List pages read through `publicRead()` and omit a section on failure. Detail pages
(`/articles/[slug]`, `/projects/[slug]`) do not catch database errors: `null` is 404, an outage is
a server error, so search engines never see real articles as deleted. Caches wrap the inside of
`publicRead`, so a failure is never cached.

**Consequences.** Do not "fix" the detail pages by wrapping them in `publicRead`.
