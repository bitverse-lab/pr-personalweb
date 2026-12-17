# Personal OS

A personal website (Home, About, CV, Projects, Articles, Contact) plus a private `/me` workspace: tasks and calendar, career tracking, health (weight, nutrition, workouts), journal, articles, projects (portfolio), media and profile/CV. Single owner, Google sign-in.

**Stack:** Next.js 14 (App Router) · TypeScript · Drizzle ORM + PostgreSQL (Supabase) · Zod · NextAuth v5 · Supabase Storage · Tiptap · Recharts · Bootstrap 5 (Fronter template SCSS).

Architecture: `UI → Server Action → requireUserId → Zod → service → repository → DB`. Every query is scoped by `userId`; public queries only ever return published or public-safe data.

## Documentation map

| Read this | For |
| --- | --- |
| `personal-os-master-specification.pdf` | The frozen product specification — the source of truth for scope |
| `CLAUDE.md` | Architecture rules, shared components, design constraints, gotchas. Read before writing code |
| `docs/STATUS.md` | Verified current state, known problems, next steps. Then `FEATURES.md`, `ARCHITECTURE.md`, `DATA-MAP.md`, `AUDIT-2026-12.md`, `ROADMAP.md`, `decisions/` in the same folder |
| This file | Setup, environment variables, scripts, storage, failure behaviour, deployment |

## Getting started (for new developers)

**You need:** Node.js 20.9+ (`.nvmrc` pins 22, so `nvm use` works), [pnpm](https://pnpm.io/installation) (`corepack enable` picks the right version automatically), and free accounts for Supabase and Google Cloud.

```bash
git clone <repo-url> && cd <repo-folder>
pnpm install
cp .env.local.example .env.local   # Windows PowerShell: Copy-Item .env.local.example .env.local
# fill in .env.local (see "Where each value comes from" below)
pnpm db:migrate                     # create the tables in your database
pnpm dev                            # http://localhost:3000
```

Then open `/login` and sign in with the Google account set as `OWNER_EMAIL`. If something is missing, the app stops at startup with a list of the variable names that need fixing (never their values).

### Where each value comes from

1. **Database (Supabase).** Create a project, then *Project Settings → Database*. `DATABASE_URL` = pooled connection (transaction mode, port 6543); `DIRECT_URL` = Session pooler string (port 5432). Use your own project for development, never the production one.
2. **Google sign-in.** Google Cloud Console → *APIs & Services → Credentials → OAuth client ID (Web)*. Add `http://localhost:3000/api/auth/callback/google` as an authorised redirect URI, then copy the client ID/secret into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
3. **`AUTH_SECRET`.** `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
4. **`OWNER_EMAIL`.** The Google account that may enter `/me`. Every developer uses their own local database, so each can set their own address.
5. **Optional:** `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` enable uploads; `RESEND_*` enables contact-form emails; analytics variables. The app runs without them.

### Before you open a pull request

```bash
pnpm check    # typecheck + lint + unit tests (the same as CI)
```

Conventions: keep the layering `UI → Server Action → requireUserId → Zod → service → repository`; every query must filter by `userId`; change the schema through `pnpm db:generate` + `pnpm db:migrate`. Never commit `.env.local` or any secret. `personal-os-master-specification.pdf` is the product spec.

### Browser tests

Install Playwright's Chromium browser once, then run the non-mutating browser and accessibility checks:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

The tests check public-route rendering, the signed-out `/me` redirect, and automatically detectable
WCAG 2.1 A/AA issues on the public pages. This does not replace keyboard, screen-reader, or manual
contrast testing. The test runner starts the app on port 3001, or reuses an existing local server there. Locally,
it uses the app's normal environment and may read public data from the configured database; the
included tests do not sign in, submit forms, or write records. CI starts the app with dummy
credentials and an unreachable local database URL, so it does not access Supabase or external
services. To test another running instance, set `PLAYWRIGHT_BASE_URL`. Authenticated flows and
tests that mutate data are intentionally not configured yet.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase pooled connection (runtime) |
| `DIRECT_URL` | Supabase **Session pooler** string (migrations only; the raw direct host is IPv6-only) |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth client |
| `AUTH_SECRET` | Random 32-byte secret for session tokens |
| `AUTH_URL` | Base URL of the app |
| `OWNER_EMAIL` | The only Google account allowed into `/me`, and the owner of all public content |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | File uploads (Supabase Storage). **Secret, server-only.** |
| `RESEND_API_KEY` / `CONTACT_TO` / `CONTACT_FROM` | Optional: email a notification for each contact-form message (Resend). Without them, messages still land in the `/me` inbox. **API key is secret.** |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` / `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | Optional cookie-free visitor statistics for the public site (use one). Public values, not secrets. Never loads in development or inside `/me`. |
| `SITE_URL` | Public URL of the deployed site (sitemap, robots, social links) |

`.env*.local` is git-ignored. Never commit or share the service-role key.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js dev, production build, production server |
| `pnpm check` | Typecheck + lint + tests in one go (what CI runs) |
| `pnpm lint` | ESLint (only `<img>` warnings from the template are expected) |
| `pnpm test` | Vitest unit tests (calculations, validation, upload rules) |
| `pnpm test:e2e` | Playwright smoke tests and automated WCAG 2.1 A/AA checks for public pages |
| `pnpm db:generate` | Write a migration for a change in `src/db/schema/` |
| `pnpm db:migrate` | Apply pending migrations to the database in `DIRECT_URL` |
| `pnpm db:baseline` | Once, on a database built with `db:push` before migrations: mark the existing migrations applied |

Run `pnpm build` with the dev server stopped and `.next` deleted; a concurrent dev server corrupts the build cache.

## Docker

A production image (Next.js standalone server, non-root user, health check) built from `Dockerfile`:

```bash
docker compose up --build -d   # build and start → http://localhost:3001
docker compose logs -f web     # follow logs
docker compose down            # stop
```

- `.env.local` is passed to the build as a BuildKit secret (the env check runs at build time) and to
  the container at runtime via `env_file`. It never lands in an image layer, and `.dockerignore`
  keeps it (and `Fronter_ReactJs/`) out of the build context.
- Port 3001 matches `AUTH_URL` and the Google OAuth redirect; change all three together.
- The database is still Supabase; the container does not run Postgres.
- For day-to-day development keep using `pnpm exec next dev -p 3001`. Standalone output is enabled
  only inside the image (`NEXT_OUTPUT=standalone`); a local Windows standalone build leaves pnpm
  symlinks in `.next/standalone` that make `next dev` fail with `EPERM`. If that ever happens,
  delete `.next` (`cmd /c rmdir /s /q .next`).

## File storage

Uploads use two Supabase Storage buckets, created automatically on first upload:

- `public-media`: images (JPG/PNG/WebP/GIF, ≤ 5 MB). Public URLs, unguessable keys.
- `private-docs`: application documents (PDF/DOCX, ≤ 10 MB). Never public; opened through 60-second signed links.

Deleting an image removes the file immediately, but Supabase's CDN can keep serving a cached copy of a public image for up to an hour.

Uploads go browser → Supabase directly via a one-time signed URL for a server-chosen key. The server then re-reads the stored bytes and verifies the real file type before the file can be used. SVG and other active content are refused.

## Startup checks

`src/server/env.ts` validates the environment when the server first touches the database: required variables must be present and well-formed, the two Supabase storage variables must be set together, and a clear list of problems (variable names only, never values) is shown otherwise.

## Security notes

- **Known dependency advisories.** `pnpm audit --prod` still reports issues in `next@14.2.35` (fixed only in Next 15+) and Tiptap 2. Mitigations in place: the built-in image optimizer (`/_next/image`) is disabled, stored rich-text documents reject prototype-pollution keys, and `postcss` is overridden to a patched version. The Windows-only remote-code-execution advisory does not apply to Linux hosts. Upgrading to Next 15+ is the proper fix and is planned after browser end-to-end tests exist.

- All `/me` routes are behind middleware, and **every server action independently calls `requireUserId()`**.
- Rich text is stored as validated JSON (whitelisted nodes, `http(s)`/`mailto` links, `http(s)` images) and rendered as React elements. There is no raw HTML rendering anywhere.
- `/me/settings/data/export` downloads all of your records as one JSON file (auth required, never cached). Login tokens are never included.
- Security headers (`nosniff`, frame denial, referrer/permissions policy, HSTS) are set in `next.config.mjs`. `/me` and `/login` are `noindex` and `no-store`.
- Application error logs use `src/lib/report-error.ts`, which records only a fixed error area and an allowlisted JavaScript error type. It deliberately omits exception messages, stacks, SQL parameters, user identifiers and request content. No third-party error-monitoring SDK is configured; choose and configure a provider only after reviewing its data-processing and retention settings.
- A strict Content-Security-Policy is **not** enabled yet: the template's inline styles and the YouTube modal need a tuned policy. Add one (start with report-only) before launch if desired.
- Rate limits: the contact form counts recent messages per hashed sender in the database; `/api/trace` (one database round trip per call) allows 20 calls a minute per address and 300 overall, counted in memory per server instance. Other endpoints have none; add a host/WAF rule if they are abused.

## SEO and sharing

- Site name, favicon (`public/icon.svg`), and the default 1200×630 preview (`public/og-default.png`) are static; the name comes from your profile. Articles and projects use their own cover image as the preview when they have one.
- `robots.txt`, `sitemap.xml` (pages, articles, projects) and an RSS feed at `/feed.xml`. Canonical URLs and JSON-LD (Person, Article, CreativeWork) are set automatically.
- `next/og` (dynamic image generation) is **not** used: in Next 14 it builds a broken font path on Windows.

## Public features at a glance

- **Articles:** table of contents (3+ headings), anchor links, reading-progress bar, share buttons (LinkedIn, X, WhatsApp, email, copy link, native share), older/newer navigation, related articles, RSS.
- **Projects:** search, category and technology filters, image lightbox, previous/next project.
- **Testimonials:** managed in `/me/testimonials`; only published ones show on the home page.
- **Analytics:** optional Plausible or Umami (cookie-free); off unless configured.

## Contact form

Visitors send messages from `/contact` and the home page. Every message is saved to the database and appears in **`/me/inbox`** (with an unread badge and Reply/Delete/Undo); if `RESEND_API_KEY` is set you also get an email. Spam protection: a hidden honeypot field, a minimum fill time, and a limit of 3 messages per sender per hour and 30 per day. Senders are identified only by a salted IP hash, never the raw address. Message text is stored and shown as plain text.

## Privacy notice

`/privacy` is generated from the real configuration (it mentions email delivery or analytics only when they are switched on) and is linked from the contact form and the footer. It is a plain-language description of what the site does, not legal advice.

## Shared UI building blocks

Reach for these before writing new markup; they exist so the workspace stays one interface
rather than a collection of pages that each solved the same problem differently.

| Component | Use it for |
| --- | --- |
| `shared/DialogShell` | Every modal. Gives the backdrop, focus trap, Escape, scroll lock, a labelled heading and a close button. Pass only the contents and a footer. |
| `shared/ConfirmDialog` | Confirming a destructive action. Shows a spinner while the delete runs. |
| `shared/EmptyState` | "Nothing here yet", with an optional link (`actionHref`) or in-place action (`onAction`). |
| `shared/PageSkeleton` | A route's `loading.tsx`. Pick the `variant` that matches the page: `cards`, `list`, `detail`, `board`. |
| `me/WorkspaceError` | A workspace route's `error.tsx`. Pass `what` ("your tasks") for the wording. |
| `me/MePageHeader` | The title block of a workspace page, with an optional back link. |
| `ToastProvider` / `useToast` | Confirmations and failures, with an optional Undo action. |

**Design tokens.** Colours live in SCSS. `_variables.scss` holds the template's palette;
`_me-shell.scss` republishes the few that React needs as CSS custom properties
(`var(--app-primary)`, `--app-surface`, `--app-border`). Chart colours come from
`src/lib/chart-theme.ts`. Do not paste hex values into `.tsx`.

## Failure behaviour

Two deliberate rules, because the public site is what strangers see:

- **List pages degrade, they do not crash.** Home, `/projects` and `/articles` read through
  `publicRead()` in `src/lib/data/site-cache.ts`: if the database is unreachable the section is
  simply left out and the page still renders. This also keeps `next build` from failing while
  prerendering, so a database hiccup never blocks a deploy.
- **Detail pages do not lie.** `/articles/[slug]` and `/projects/[slug]` deliberately do *not*
  swallow database errors: `null` means "no such article" and becomes a 404, while an outage
  surfaces as a server error. Turning an outage into a 404 would tell search engines that real
  articles had been deleted.

In the workspace, `me/ActionErrorWatcher` catches Server Actions that fail by throwing rather
than returning `{ ok: false }`. It tells an expired session apart from any other failure and
offers to sign in again, so a click never silently does nothing.

## Public site behaviour

Until a name is saved in **Profile & CV**, public pages show a neutral "being set up" state. Once filled in, the navbar, footer, hero, About, CV, contact details and "Available for work" badge all come from your profile, and menu items for Projects and Articles appear only when something is published.

## Accessibility

- `next lint` runs `eslint-plugin-jsx-a11y` (recommended set). Three rules are off on purpose and documented in `.eslintrc.json`: dialog panels stop click propagation, and dialogs move focus to their first field; keyboard users have Escape, a Tab focus trap and Cancel buttons.
- Every page has one `<h1>`, a `<main>` landmark and a "Skip to main content" link; the mobile menu closes with Escape; keyboard focus always shows a ring (`:focus-visible`).
- Text colours meet WCAG AA (4.5:1): the template's light success/warning/info tones are darkened globally in `_me-shell.scss`, chart labels use `#5f6368`.
- Dialogs lock page scrolling while open, carry a visible close button, and get unique heading ids from `useId()`.
- Toasts announce politely when they confirm something (`role="status"`) and interrupt only on failure (`role="alert"`).
- Not yet covered: a screen-reader pass and automated axe/Playwright checks in a real browser.

## Workspace shortcuts

`Ctrl/⌘ + K` opens global search and commands (tasks, events, applications, articles, projects, journal, files; plus quick actions). `c` on the Overview jumps to Quick capture.

## Backups (a database backup alone is not enough)

1. **Database:** on a paid Supabase plan enable daily backups/PITR. On any plan you can take a manual dump with the Session pooler string:
   `pg_dump "$DIRECT_URL" --no-owner --format=custom -f backup-$(date +%F).dump`
2. **Files:** the two storage buckets are separate from the database. Download them periodically (Supabase dashboard → Storage, or the S3-compatible endpoint), or a restore will have rows pointing at missing files.
3. **Verify** a restore now and then: load the dump into a scratch database and confirm row counts and that a few uploaded files open.

## Deployment checklist

- [ ] Set all environment variables on the host (including `SITE_URL` and the production `AUTH_URL`).
- [ ] Add the production URL to the Google OAuth client's authorised redirect URIs (`<url>/api/auth/callback/google`).
- [ ] `pnpm db:migrate` against the production database (a new, empty one; the current Supabase database is already baselined).
- [ ] Confirm `OWNER_EMAIL` is correct, then sign in once so the profile row exists.
- [ ] Fill in **Profile & CV** so the public pages stop showing the template's placeholder content.
- [ ] Check `/robots.txt`, `/sitemap.xml`, and that `/me` redirects to `/login` when signed out.
- [ ] Run `pnpm lint`, `pnpm test` and `pnpm build`.

## Known limits and deferred work

Google Calendar sync, recurring events, article revision history, multi-user roles, progress photos, and Playwright end-to-end tests.
