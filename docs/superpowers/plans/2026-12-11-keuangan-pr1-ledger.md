# Keuangan PR 1 — Ledger Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Accounts with pockets, a signed ledger (income, expense, transfer, adjustment), derived balances, and the Kantong and Transaksi screens in `/me/money`.

**Architecture:** New domain following the house pattern: `src/db/schema/finance.ts` → `src/server/repositories/finance-repository.ts` → `src/server/services/finance-service.ts` (transactions, ownership checks, ledger rules) → `src/features/money/actions.ts` (Server Actions) → pages under `src/app/me/money/` and components under `src/components/me/money/`. Pure money logic lives in `src/features/money/*.ts` with Vitest tests.

**Tech Stack:** Next 14 App Router, Drizzle 0.45 + postgres-js, Zod 4, Bootstrap 5 + WorldNIC tokens, react-icons/fi, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-11-keuangan-design.md` (PR 1 of 3: "ledger"). Plans, targets, bills, the Ringkasan tab and the Overview card are PR 2 and 3, not here.

## Global Constraints

- Chain: UI → Server Action → `requireUserId()` → Zod `safeParse` → service → repository → DB → `revalidatePath()` → `ActionResult<T>` (`src/types/action-result.ts`).
- Every repository query filters by `userId`. Every client-supplied id (account, pocket, category, transaction) is loaded with `userId` before use; unknown or foreign → `{ ok: false, error: "… tidak ditemukan" }`.
- Amounts: whole rupiah, `bigint` with `mode: "number"`; one amount ≤ `1_000_000_000_000`.
- Balances, totals: derived (`sum(amount)`), never stored.
- Transaction date = user's local day: `todayInUserTz()` from `src/lib/timezone.ts`.
- Schema via `pnpm db:generate` then `pnpm db:migrate`; never `db:push`. Migration is `0004_*`.
- `/me` CSS scoped under `.me-shell`; colours are tokens, never hex in `.tsx`. Pocket `tone` is a `StatTone` (`src/components/me/StatCard.tsx`).
- Copy in Indonesian. Fits a 360px phone with no sideways scrolling.
- Reuse: `MePageHeader`, `StatCard`, `DialogShell`, `ConfirmDialog`, `EmptyState`, `PageSkeleton`, `WorkspaceError`, `useToast` (Undo).
- Never run `pnpm build` while the dev server on 3001 runs; build in a separate worktree with `node --env-file=../personal-website-verindra/.env.local node_modules/next/dist/bin/next build`.
- Commits carry no Claude attribution.

## Review Focus

1. A transfer whose source and destination are the same pocket, or whose amount is 0 → rejected with a message, nothing written. (Task 3, Task 4)
2. Editing the amount or date of one side of a transfer → both rows change; deleting one side → both rows go. (Task 4)
3. Recording into an archived pocket, or a pocket of another user → rejected. (Task 4)
4. Archiving a pocket with a non-zero balance, or the main pocket → rejected; archiving an account with any non-zero pocket → rejected. (Task 4)
5. Ambiguous amounts such as `1.5`, `1.2.3`, `12.34` without a suffix → parse error, never a guess; `1.500` → 1500. (Task 1)

---

### Task 1: Amount parsing and formatting

**Files:**
- Create: `src/features/money/amount.ts`
- Test: `src/features/money/amount.test.ts`

**Interfaces:**
- Produces: `parseAmount(input: string): number | null`, `formatRupiah(n: number): string`, `MAX_AMOUNT = 1_000_000_000_000`.

- [ ] **Step 1: Write the failing tests**

```ts
test.each([
  ["1250000", 1_250_000], ["1.250.000", 1_250_000], ["Rp 1.250.000", 1_250_000], ["rp1.500", 1_500],
  ["25rb", 25_000], ["25k", 25_000], ["25 ribu", 25_000], ["1,5jt", 1_500_000], ["1.5jt", 1_500_000],
  ["1,25 juta", 1_250_000], ["0", 0],
])("parseAmount(%s) = %d", (s, n) => expect(parseAmount(s)).toBe(n));

test.each(["", "abc", "1.5", "1.2.3", "12.34", "1,5", "-5000", "1,2345jt", "1.0001rb", "1000000000001"])(
  "parseAmount(%s) is null", (s) => expect(parseAmount(s)).toBeNull());

test("formatRupiah", () => {
  expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
  expect(formatRupiah(-80_000)).toBe("−Rp 80.000");
  expect(formatRupiah(0)).toBe("Rp 0");
});
```

- [ ] **Step 2: Run** `pnpm vitest run src/features/money/amount.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** in `amount.ts`. Rules: trim, case-insensitive, optional `rp` prefix, spaces ignored. Suffix `rb|ribu|k` ×1 000, `jt|juta` ×1 000 000; with a suffix the number may carry one `.` or `,` decimal separator and the result must be a whole rupiah. Without a suffix accept only `^\d+$` or `^\d{1,3}(\.\d{3})+$`. Result > `MAX_AMOUNT` → null. `formatRupiah` uses `Intl.NumberFormat("id-ID")` for the digits; the minus sign is `−` (U+2212) before `Rp`.
- [ ] **Step 4: Run** the test — Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): parse and format rupiah amounts`

### Task 2: Schema and migration

**Files:**
- Create: `src/db/schema/finance.ts`
- Modify: `src/db/schema/index.ts` (add `export * from "./finance";`)
- Create (generated): `src/db/migrations/0004_*.sql` + `meta/`

**Interfaces:**
- Produces (Drizzle tables): `financeAccounts` (`finance_account`), `financePockets` (`finance_pocket`), `financeCategories` (`finance_category`), `financeTxns` (`finance_txn`); types `TxnKind = "income" | "expense" | "transfer" | "adjustment"`, `CategoryKind = "expense" | "income"`.

- [ ] **Step 1: Write the schema** exactly as the spec's Data model table for these four tables, with two PR 1 differences: `finance_txn` has `batch_id uuid null` but **no** `plan_id`, `bill_id`, `bill_period` (PR 2/3 add them with their own migrations). Use the `userRef()` helper pattern from `src/db/schema/health.ts`. Add: partial unique index `finance_pocket (account_id) where is_main`; indexes `(user_id, pocket_id, date)`, `(user_id, date)`, `(transfer_id)`, `(batch_id)`; check constraints `amount <> 0`, `kind <> 'income' or amount > 0`, `kind <> 'expense' or amount < 0`, `kind <> 'transfer' or transfer_id is not null`. `pocket_id` FK `on delete restrict`; `category_id` FK `on delete set null`; `finance_pocket.account_id` FK `on delete cascade`.
- [ ] **Step 2: Run** `pnpm db:generate` — Expected: one new `0004_*.sql` containing only `CREATE TABLE "finance_…"` statements, indexes and checks. Read it; nothing touches existing tables.
- [ ] **Step 3: Run** `pnpm db:migrate` — Expected: applies `0004` with no error.
- [ ] **Step 4: Run** `pnpm typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): finance tables`

### Task 3: Input schemas

**Files:**
- Create: `src/features/money/schema.ts`
- Test: `src/features/money/schema.test.ts`

**Interfaces:**
- Consumes: `MAX_AMOUNT` (Task 1).
- Produces: `recordTxnSchema` → `{ kind: "income" | "expense"; pocketId: uuid; amount: int 1..MAX; date: YYYY-MM-DD; categoryId?: uuid | null; note?: string ≤ 500 | null }`; `transferSchema` → `{ fromPocketId; toPocketId; amount; date; note? }` with refine `fromPocketId !== toPocketId` ("Kantong asal dan tujuan sama"); `adjustSchema` → `{ pocketId; actualBalance: int 0..MAX; date }`; `updateTxnSchema` → `{ id: uuid; amount; date; categoryId?; note? }` (amount is the unsigned size; the service restores the sign); `pocketSchema` → `{ accountId; name 1..40; icon 1..40; tone: StatTone }`; `accountSchema` → `{ name 1..40 }`; `idSchema` → `{ id: uuid }`; `txnFilterSchema` → `{ month?: YYYY-MM; accountId?; pocketId?; categoryId?; kind?; q?: string ≤ 100 }`.

- [ ] **Step 1: Write the failing tests:** valid record passes; `amount: 0` fails; `amount: MAX_AMOUNT + 1` fails; transfer with equal pocket ids fails with message `"Kantong asal dan tujuan sama"`; `date: "2026-13-01"` fails; `tone: "#ff0000"` fails; `txnFilterSchema.parse({ month: "2026-12" })` passes and `{ month: "12-2026" }` fails.
- [ ] **Step 2: Run** `pnpm vitest run src/features/money/schema.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** with Zod 4, Indonesian messages like `src/features/health/schema.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): input schemas`

### Task 4: Repository and service (ledger rules, ownership, seeding)

**Files:**
- Create: `src/server/repositories/finance-repository.ts`
- Create: `src/server/services/finance-service.ts`
- Test: `src/server/services/finance-service.test.ts`

**Interfaces:**
- Consumes: tables (Task 2), schema output types (Task 3).
- Produces:
  - `financeRepository` — every method takes `userId` and an optional `tx` (defaults to `db`): `findPocket(userId, id, tx?)`, `findAccount(userId, id, tx?)`, `findCategory(userId, id, tx?)`, `findTxn(userId, id, tx?)`, `txnsByTransfer(userId, transferId, tx?)`, `insertTxns(rows, tx)`, `updateTxns(userId, ids, patch, tx)`, `deleteTxns(userId, ids, tx)`, `pocketBalance(userId, pocketId, tx?)`, `balances(userId)` → `{ pocketId, balance }[]`, `listAccountsWithPockets(userId)`, `listCategories(userId)`, `listTxns(userId, filter)`, `countAccounts(userId)`, `insertAccount`, `insertPocket`, `updatePocket`, `archivePocket`, `archiveAccount`, `insertCategories`.
  - `financeService` — `ensureSetup(userId): Promise<void>`; `record(userId, input): Promise<ActionResult<TxnDto>>`; `transfer(userId, input): Promise<ActionResult<{ transferId: string }>>`; `adjust(userId, input): Promise<ActionResult<TxnDto | null>>`; `updateTxn(userId, input)`; `deleteTxn(userId, id): Promise<ActionResult<{ restore: NewTxnRow[] }>>`; `restoreTxns(userId, rows)`; `addAccount`, `addPocket`, `updatePocket`, `archivePocket(userId, id)`, `archiveAccount(userId, id)`; `overview(userId): Promise<MoneyOverview>` (accounts → pockets with balances, account totals, grand total); `history(userId, filter): Promise<TxnDayGroup[]>` (newest day first, each with its rows and the day's income/expense totals; transfers and adjustments excluded from totals).
  - DTO types `TxnDto`, `MoneyOverview`, `TxnDayGroup` exported from `src/features/money/types.ts` (pure file, safe for client components).

- [ ] **Step 1: Write the failing tests.** Mock `@/db` with `{ db: { transaction: (fn) => fn("tx") } }` and mock `financeRepository` with `vi.fn()`s. Cases:
  - `record` with a pocket the repository does not return for this user → `{ ok: false }`, `insertTxns` not called.
  - `record` into an archived pocket → `{ ok: false, error: "Kantong sudah diarsipkan" }`.
  - `record` expense of 25 000 → inserts one row with `amount: -25000`, `kind: "expense"`.
  - `record` with a category of kind `income` on an expense → `{ ok: false }`.
  - `transfer` 100 000 between two owned pockets in different accounts → one `insertTxns` call, two rows, amounts `-100000` and `100000`, same `transferId` and date.
  - `transfer` where the destination is foreign → `{ ok: false }`, nothing inserted.
  - `adjust` pocket balance 50 000 to actual 80 000 → one `adjustment` row `+30000`; balance already equal → `{ ok: true, data: null }`, nothing inserted.
  - `updateTxn` on one side of a transfer with amount 70 000 → `updateTxns` called with both ids, the source getting `-70000` and the destination `70000`.
  - `deleteTxn` on one side of a transfer → `deleteTxns` called with both ids; result `restore` holds both rows.
  - `archivePocket` with balance ≠ 0 → `{ ok: false, error: "Kosongkan kantong dulu" }`; main pocket → `{ ok: false, error: "Kantong Utama tidak bisa diarsipkan" }`.
  - `archiveAccount` when any pocket balance ≠ 0 → `{ ok: false }`.
  - `ensureSetup` when `countAccounts` is 0 → inserts accounts BCA and Jago, each with one `is_main` pocket "Utama", and the categories Makan, Transport, Tagihan, Belanja, Hiburan, Kesehatan, Lainnya (expense) and Gaji, Lainnya (income); when > 0 → inserts nothing.
- [ ] **Step 2: Run** `pnpm vitest run src/server/services/finance-service.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the repository (Drizzle, `and(eq(table.userId, userId), …)` on every query; `balances` is one `select pocket_id, sum(amount)::bigint … group by pocket_id`) and the service. Every write path runs in `db.transaction`, re-loads each referenced id with `userId` inside the transaction, then writes. `ensureSetup` runs in one transaction and is safe to call on every page load (count first).
- [ ] **Step 4: Run** — Expected: PASS. Then `pnpm check` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(money): ledger service with ownership checks`

### Task 5: Server Actions

**Files:**
- Create: `src/features/money/actions.ts`

**Interfaces:**
- Consumes: `financeService` (Task 4), schemas (Task 3).
- Produces (all `"use server"`, each `requireUserId()` → `safeParse` → service → `revalidatePath("/me/money", "layout")`): `recordTxn(input: unknown)`, `transferMoney(input: unknown)`, `adjustBalance(input: unknown)`, `updateTxn(input: unknown)`, `deleteTxn(id: string)`, `restoreTxns(rows: unknown)`, `addAccount(input: unknown)`, `addPocket(input: unknown)`, `updatePocket(input: unknown)`, `archivePocket(id: string)`, `archiveAccount(id: string)`. Reads: `getMoneyOverview()` (calls `ensureSetup` first), `getTxnHistory(filter: unknown)` (falls back to the current month on invalid input).

- [ ] **Step 1: Implement** following `src/features/health/weight-actions.ts`. `restoreTxns` validates the rows with a Zod schema and passes them through the service, which re-checks pocket ownership before re-inserting.
- [ ] **Step 2: Run** `pnpm check` — Expected: PASS.
- [ ] **Step 3: Commit** `feat(money): server actions`

### Task 6: Kantong screen, layout and navigation

**Files:**
- Create: `src/app/me/money/layout.tsx`, `src/app/me/money/page.tsx` (redirects to `/me/money/pockets` until PR 3), `src/app/me/money/pockets/page.tsx`, `src/app/me/money/loading.tsx` (`PageSkeleton variant="cards"`), `src/app/me/money/error.tsx` (`WorkspaceError what="keuanganmu"`)
- Create: `src/components/me/money/MoneyTabs.tsx` (copy of `HealthTabs` pattern; tabs Kantong `/me/money/pockets`, Transaksi `/me/money/transactions`), `PocketBoard.tsx`, `PocketDialog.tsx`, `AccountDialog.tsx`
- Modify: `src/components/layout/MeSidebar.tsx` (group "Hidup", after Kesehatan: `{ label: "Keuangan", href: "/me/money", icon: FiPocket, tone: "green" }`; the phone "Lainnya" sheet picks it up from the same list — verify)
- Modify: `src/styles/me/_components.scss` (money block, scoped)

**Interfaces:**
- Consumes: `getMoneyOverview`, `addAccount`, `addPocket`, `updatePocket`, `archivePocket`, `archiveAccount` (Task 5); `MoneyOverview` (Task 4).
- Produces: `PocketBoard({ overview }: { overview: MoneyOverview })`; buttons on each pocket emit `onMove(pocketId)` and `onAdjust(pocketId)` that Task 7 wires to its dialogs.

- [ ] **Step 1: Build the page.** Header `MePageHeader title="Keuangan" description="Rekening, kantong, dan ke mana uangmu pergi."`, grand total as a `StatCard`, then one WorldNIC card per account: `card-header` with the account name and total, body listing pockets (icon tile in the pocket's tone, name, balance; negative balance in the danger text token with "minus"). Per pocket menu: Ubah, Pindah, Sesuaikan saldo, Arsipkan (ConfirmDialog; a non-zero balance shows the service's message as a toast). "Kantong baru" per account, "Rekening baru" in the header actions.
- [ ] **Step 2: Verify** in the running dev server at 1440px and 360px: `/me/money` lands on Kantong showing BCA and Jago with Utama Rp 0; no sideways scrolling; sidebar and Lainnya sheet show Keuangan.
- [ ] **Step 3: Run** `pnpm check` — Expected: PASS.
- [ ] **Step 4: Commit** `feat(money): Kantong screen and navigation`

### Task 7: Catat, Pindah, Sesuaikan and the Transaksi screen

**Files:**
- Create: `src/components/me/money/AmountInput.tsx`, `TxnDialog.tsx` (tabs Keluar · Masuk · Pindah; edit mode for an existing row), `AdjustDialog.tsx`, `TxnHistory.tsx`, `TxnFilters.tsx`, `MoneyFab.tsx`
- Create: `src/app/me/money/transactions/page.tsx`
- Modify: `src/components/me/money/PocketBoard.tsx` (wire `onMove`, `onAdjust`; when archiving fails with `Kosongkan kantong dulu`, the toast offers "Pindahkan ke Utama", which opens Pindah prefilled with the whole balance to that account's Utama), `src/app/me/money/layout.tsx` (mount `MoneyFab`)

**Interfaces:**
- Consumes: `parseAmount`, `formatRupiah` (Task 1); `recordTxn`, `transferMoney`, `adjustBalance`, `updateTxn`, `deleteTxn`, `restoreTxns`, `getTxnHistory` (Task 5); `TxnDayGroup` (Task 4).
- Produces: `AmountInput({ value, onChange, id, label }: { value: number | null; onChange(n: number | null): void; id: string; label: string })` — `inputMode="numeric"`, shows `parseAmount` errors inline as "Jumlah tidak dikenali".

- [ ] **Step 1: Build.** `TxnDialog` in `DialogShell` (a bottom sheet on phones through the existing dialog styles). Fields per the spec sketch: kind segment, amount, pocket select grouped by account (`<optgroup>`), category chips filtered by kind (hidden for Pindah), date defaulting to today from the server, note. Pindah shows "Dari" and "Ke". `MoneyFab` uses the `.cal-fab` look (shared class or same rules) with `aria-label="Catat transaksi"`, visible on phones only. Transaksi page reads `searchParams` through `txnFilterSchema`; filters month (prev/next), account, pocket, category, kind, and note search, all as links/GET form so the URL is shareable; days grouped with totals; tapping a row opens `TxnDialog` in edit mode with Hapus (Undo toast through `restoreTxns`).
- [ ] **Step 2: Verify** in the dev server: record an expense of `25rb` from BCA · Utama → balance −Rp 25.000 shown in red; move Rp 100.000 from Jago · Utama to BCA · Utama; adjust BCA · Utama to Rp 500.000; Transaksi shows all three under today; delete the transfer and Undo restores both sides.
- [ ] **Step 3: Run** `pnpm check` — Expected: PASS.
- [ ] **Step 4: Commit** `feat(money): record, move, adjust and transaction history`

### Task 8: Export, e2e, status doc, 360px audit, build

**Files:**
- Modify: `src/server/services/export-service.ts` (tables map + group `{ label: "Keuangan", tables: ["financeAccounts", "financePockets", "financeCategories", "financeTxns"] }`)
- Modify: `e2e/support/owner-db.ts` (`sweepE2ERows`: delete `finance_txn` rows whose `transfer_id` is shared with, or whose pocket belongs to, an account named `E2E · %`; then delete those accounts — pockets cascade)
- Create: `e2e/money.spec.ts`
- Modify: `docs/PROJECT-STATUS.md`

- [ ] **Step 1: Write `e2e/money.spec.ts`** (live DB, skipped on CI like `career.spec.ts`, serial). It creates two accounts `E2E · A <tag>` and `E2E · B <tag>` and only ever touches their pockets. Tests:
  - "an expense lowers the pocket and shows in history": record `25rb` expense from A · Utama → A total shows `−Rp 25.000`; Transaksi lists it under today.
  - "a move across accounts keeps the grand total": note the grand total, move `Rp 100.000` from A · Utama to B · Utama → A and B change by ∓100 000, grand total unchanged.
  - "editing one side of a move edits both": edit the move to `70rb` → A and B reflect 70 000.
  - "delete and undo restores both sides of a move".
  - "a pocket with money cannot be archived": archive attempt shows `Kosongkan kantong dulu`.
  - at 360×740: Kantong, Transaksi and the open Catat dialog have `scrollWidth <= clientWidth`.
- [ ] **Step 2: Run** `npx playwright test e2e/money.spec.ts --workers=1` — Expected: all pass; afterwards the database has no `E2E ·` finance account.
- [ ] **Step 3: Export check:** Settings → Data → export downloads JSON with a `financeTxns` key (manual check in dev server, or the existing export test if one covers groups).
- [ ] **Step 4: Update** `docs/PROJECT-STATUS.md`: Keuangan domain, PR 1 shipped, PR 2/3 pending, link to the spec.
- [ ] **Step 5: Run** `pnpm check`, then the build in a separate worktree (Global Constraints) — Expected: both pass. Run `e2e/mobile-shell.spec.ts` and `e2e/accessibility.spec.ts` — Expected: pass.
- [ ] **Step 6: Commit** `feat(money): export, e2e and status`, push `feat/keuangan`, open the PR to `main` (no Claude attribution).
