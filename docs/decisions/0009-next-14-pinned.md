# ADR-0009: Stay on Next.js 14 for now

- Status: accepted, under review (AUD-01) · Date: 2026-09-20 (first commit with Next 14.2.35, `0de5dca`)
- Source: `pnpm audit --prod` 2026-12-18; `next.config.mjs:12`

**Context.** Most advisories are fixed only in Next 15.5.x, which needs React 19 compatibility
work across Tiptap, FullCalendar, Recharts and dnd-kit.

**Decision.** Stay on 14.2.35 and reduce exposure: the image optimizer is off
(`images.unoptimized: true`), a prototype-pollution guard exists in `validateDoc`, and a PostCSS
override is in `pnpm-workspace.yaml`.

**Consequences.** 30 audit findings remain open. The upgrade is `ROADMAP.md` R-01.
