# ADR-0006: Health and Keuangan use the owner's timezone; Tasks and Calendar use UTC

- Status: accepted (known inconsistency) · Date: unknown
- Source: `src/lib/timezone.ts` (`todayInUserTz`), `CLAUDE.md` "Conventions"

**Decision.** Date-sensitive domains read a `tz` cookie (default `Asia/Jakarta`). Tasks and
Calendar predate that and stay on UTC. Do not mix them in one feature.

**Consequences.** Repeating events expand in the server timezone on the Overview
(`src/app/me/page.tsx:103`). Unifying them is possible work, not scheduled.
