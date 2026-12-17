# ADR-0005: JWT sessions, one owner

- Status: accepted · Date: unknown (initial design, 2026-09-20 or soon after)
- Source: `src/middleware.ts`, `src/server/auth/config.ts:15`

**Decision.** NextAuth v5 with Google and JWT sessions. Middleware runs on the Edge runtime and
cannot reach Postgres, so the session must be self-contained. Only `OWNER_EMAIL` can sign in.

**Consequences.** Sessions cannot be revoked server-side before they expire. `/me` is guarded by
middleware and again in `me/layout.tsx`; every action calls `requireUserId()`.
