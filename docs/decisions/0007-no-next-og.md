# ADR-0007: No `next/og`; OG images are static files

- Status: accepted · Date: unknown
- Source: `CLAUDE.md` gotcha 3

**Decision.** `ImageResponse` crashes on Windows (`path.join` on a `file://` URL), so every such
route was removed and OG images live in `public/`.

**Consequences.** Do not reintroduce them while development happens on Windows.
