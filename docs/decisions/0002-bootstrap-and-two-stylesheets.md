# ADR-0002: Bootstrap 5 with two separate stylesheets, not Tailwind and shadcn

- Status: accepted · Date: unknown (decided at the start; restated by the owner later)
- Source: `CLAUDE.md` "Design constraint"; spec §7 chose Tailwind and shadcn/ui

**Context.** The owner bought the Fronter template for the public site and uses WorldNIC as the
look for the workspace.

**Decision.** Keep Bootstrap 5. Public site loads Fronter SCSS (`src/styles/legacy`);
the workspace loads its own tokens (`src/styles/me`) scoped under `.me-shell`. The two are
never loaded together. No other CSS framework or component library is added.

**Consequences.** The spec's UI row is not followed. Client-side navigation does not unload CSS,
so links between the two areas open a new tab or a full page load.
