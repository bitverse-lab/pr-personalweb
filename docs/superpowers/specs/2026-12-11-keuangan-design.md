# Keuangan — money management in `/me`

Date: 2026-12-11 · Status: draft, awaiting owner approval

## Why

The owner wants to plan where each salary goes and to see where the money actually went, in the
same workspace that already runs their tasks, calendar, career and health. The reference is the
Jago app's *Kantong* (pockets): money is split into named pockets with targets and a scheduled
split. Here nothing is connected to a bank, so pockets are a faithful record and a plan, not real
sub-accounts.

## Deliberate deviation from the V1 specification

`personal-os-master-specification.pdf` (V1, frozen) has no finance domain. This is a new private
domain, owner-only, never shown on the public site. It adds no cross-domain ownership changes and
no public/private boundary changes. The only links to other domains are read-only: a card on the
Overview page and the data export.

## Goals

1. Accounts (BCA, Jago, later others such as Tunai), each holding pockets.
2. Record income, expenses, moves between pockets (inside one account or across accounts), and a
   balance correction when the record and the bank app disagree.
3. Balances per pocket and per account, always derived from the ledger.
4. "Bagi gaji": a saved split of an incoming salary across pockets, applied with one press.
5. Pocket targets with progress, and "set aside Rp X/month" when a target date is given.
6. Recurring bills that show as due and are recorded with one tap.
7. Monthly summary: income vs expense, spending per category, pockets running low.
8. A small card on `/me` (Overview): left to spend this month, bills due.

## Non-goals (V1 of this domain)

- Any third-party connection: bank, e-wallet, aggregator (Brick, Finantier, …), or OCR.
- Moving real money. Nothing here can pay, transfer or charge.
- Credit cards, paylater, loans, debts and receivables. All accounts are non-negative assets.
- Currencies other than rupiah; investments; net-worth over time.
- CSV export or bank statement import (the existing JSON data export does include this domain).
- Shared pockets (Kantong Bersama): the site has one owner.
- Recording anything automatically on a schedule.

## Anti-goals (a failure even if it "works")

- A balance that is stored and drifts from the transactions it should equal.
- A transfer saved half-way (money leaves one pocket and never arrives in the other).
- A server action that accepts a pocket, category, plan or bill id belonging to another user.
- A bill or salary split recorded without the owner pressing the button, so the record claims a
  payment that may not have happened.
- Rounding errors: rupiah amounts stored as floats.
- Needing sideways scrolling on a 360px phone.

## Constraints

- Architecture from `CLAUDE.md`: UI → Server Action → `requireUserId()` → Zod `safeParse` →
  service → repository → DB → `revalidatePath()` → `ActionResult<T>`. Every repository query
  filters by `userId`. Services own transactions.
- **Ownership of referenced ids.** Every id that arrives from the client (pocket, category, plan,
  bill, transaction) is looked up with `userId` in the same service call before it is used. A
  foreign key alone does not prove ownership.
- Schema change through `pnpm db:generate` + `pnpm db:migrate`, next migration after
  `0003_career_excitement_followup`.
- Dates: like Health, the transaction date is the user's local day — `todayInUserTz()` and the
  `tz` cookie (default `Asia/Jakarta`). Do not use the UTC convention of Tasks/Calendar.
- `/me` styling: WorldNIC tokens, scoped under `.me-shell`, colours as tokens, never hex in
  `.tsx`. Reuse `MePageHeader`, `StatCard`, `DialogShell`, `ConfirmDialog`, `EmptyState`,
  `PageSkeleton`, `WorkspaceError`, `useToast` (with Undo). Charts through `src/lib/chart-theme.ts`.
- Phones: the existing app shell (bottom nav, sheets). Everything fits 360px wide.
- Workspace language: Indonesian.

## Approaches considered

**Data shape — owner picked "accounts with pockets inside" (B).**

- A. Pockets only, like Jago. Simplest, but with money in BCA and Jago the total cannot be checked
  against either bank app.
- **B. Account → pockets (chosen).** Moving between pockets of one account is bookkeeping; moving
  across accounts is a real transfer the owner also does in the bank app. Each account's total can
  be reconciled with its bank app.
- C. YNAB-style: accounts and budget categories fully independent. Most flexible, heaviest to keep
  up by hand.

**Ledger representation — builder's call, accepted.**

- **Signed ledger rows (chosen).** One row per pocket movement with a signed amount. A transfer is
  two rows sharing a `transferId` (minus at the source, plus at the destination), written in one
  database transaction. A pocket balance is `sum(amount)`.
- One row with `from`/`to` columns. Fewer rows, but every balance and history query has to handle
  both sides. Rejected.

**Delivery — builder's call, accepted.** Three PRs in order, each usable on its own (see Delivery).

## Data model

All tables: `id uuid pk default random`, `user_id text not null references user(id) on delete
cascade`, `created_at timestamptz default now()`. Amounts are whole rupiah in `bigint`
(`mode: "number"`; the service caps a single amount at Rp 1.000.000.000.000, far inside safe
integer range). New file `src/db/schema/finance.ts`, exported from `index.ts`.

| Table | Columns | Notes |
| --- | --- | --- |
| `finance_account` | `name`, `sort int`, `archived_at` | Seeded "BCA" and "Jago" on first visit. |
| `finance_pocket` | `account_id → finance_account (cascade)`, `name`, `icon text`, `tone text`, `is_main bool`, `target_amount bigint null`, `target_date date null`, `sort int`, `archived_at` | Partial unique index: one `is_main` per account. `tone` is one of the existing sidebar tone names (`blue`, `green`, …), never a hex. |
| `finance_category` | `kind 'expense' \| 'income'`, `name`, `icon`, `sort`, `archived_at` | Seeded: Makan, Transport, Tagihan, Belanja, Hiburan, Kesehatan, Lainnya (expense); Gaji, Lainnya (income). |
| `finance_txn` | `pocket_id → finance_pocket (restrict)`, `kind 'income' \| 'expense' \| 'transfer' \| 'adjustment'`, `amount bigint` (signed, non-zero), `date date`, `category_id null → finance_category (set null)`, `note text null`, `transfer_id uuid null`, `bill_id null → finance_bill (set null)`, `bill_period date null`, `plan_id null → finance_plan (set null)`, `batch_id uuid null` | Index `(user_id, pocket_id, date)`, `(user_id, date)`, `(transfer_id)`, `(batch_id)`. Check constraints: `income ⇒ amount > 0`, `expense ⇒ amount < 0`, `transfer ⇒ transfer_id not null`. |
| `finance_plan` | `name`, `source_pocket_id → finance_pocket`, `income_category_id null` | "Bagi gaji" recipe. |
| `finance_plan_item` | `plan_id → finance_plan (cascade)`, `pocket_id → finance_pocket`, `amount bigint > 0`, `sort` | Fixed rupiah amounts. |
| `finance_bill` | `name`, `amount bigint > 0`, `pocket_id`, `category_id null`, `cadence 'monthly' \| 'yearly'`, `day int 1–31`, `month int 1–12 null` (yearly only), `starts_on date`, `archived_at` | Recurring bill template. |

**What counts as income and expense.** Month totals count only `income` and `expense` rows.
`transfer` rows move money and never count. `adjustment` rows are shown as their own line
("Selisih") and are excluded from income, expense and "Sisa bulan ini".

**Derived, never stored:** pocket and account balances, month totals, spending per category,
target progress and monthly set-aside, bill due status.

**Bill due status.** For each bill, the current period is the most recent due date on or before
today (day clamped to the month's last day, e.g. 31 → 28 Feb). It is *paid* when a `finance_txn`
exists with that `bill_id` and `bill_period`. Bills due within the next 7 days are shown as
"segera", and "Catat bayar" on such a bill records the *upcoming* period, so paying early works.
"Catat bayar" opens Catat prefilled (amount, pocket, category, today); the amount stays editable
because bills such as electricity vary.

**Ledger rules (service layer, inside one DB transaction):**

- Transfer: two rows, same `transferId`, amounts `-x` and `+x`, same date. Source ≠ destination.
- Editing or deleting one side of a transfer edits or deletes both.
- Adjustment: the owner enters the real balance; the service writes the difference as one
  `adjustment` row (no row when the difference is 0).
- A pocket may go negative (shown in red, flagged on the summary). Blocking would make the record
  lie when an expense was logged late. An account total below zero is shown as a warning.
- Archive a pocket only when its balance is 0 (the UI offers "move the rest to Utama first").
  The main pocket cannot be archived. Archive an account only when every pocket is at 0.
  Pockets and accounts with history are never hard-deleted (`restrict` FK).
- Deleting a transaction is immediate with an Undo toast, like Tasks.

**Bagi gaji (apply a plan).** Input: amount received and date. In one transaction: an income row
into the plan's source pocket (category from the plan, default Gaji), then one transfer pair per
item. The items' sum must be ≤ the amount received. The remainder stays in the source pocket.
All rows carry `plan_id` and one fresh `batch_id`, so that one application can be undone in a
single step without touching earlier applications of the same plan.

## Screens

Sidebar group "Hidup", after Kesehatan: **Keuangan** → `/me/money`. On phones it lives in the
"Lainnya" sheet (the bottom nav stays at four items). The workspace FAB on `/me/money*` opens
"Catat".

Tabs (same component as Health's tabs): **Ringkasan · Transaksi · Kantong · Rencana**.

```
Ringkasan (/me/money)                       Catat (sheet on phones, dialog on desktop)
┌──────────────────────────────────────┐    ┌─────────────────────────────┐
│ Total Rp 12.450.000                  │    │ [Keluar] [Masuk] [Pindah]   │
│ BCA Rp 7.200.000 · Jago Rp 5.250.000 │    │ Rp [ 25rb              ]    │
├──────────────────────────────────────┤    │ Kantong   [BCA · Makan ▾]   │
│ Bulan ini  Masuk 8 jt  Keluar 3,1 jt │    │ Kategori  (Makan)(Transport)│
│ [bar per kategori]                   │    │ Tanggal   [Hari ini]        │
├──────────────────────────────────────┤    │ Catatan   [           ]     │
│ Tagihan: Listrik jatuh tempo besok   │    │            [Simpan]         │
│          [Catat bayar]               │    └─────────────────────────────┘
├──────────────────────────────────────┤
│ Kantong menipis: Makan Rp 80.000     │
└──────────────────────────────────────┘
```

- **Ringkasan:** totals per account, this month's income vs expense, spending per category (bar
  chart), due bills with "Catat bayar", pockets low or negative, targets nearest to their date.
- **Transaksi:** history grouped by day with day totals; filters by month, account, pocket,
  category, kind; search in notes. Tap a row to edit.
- **Kantong:** each account as a card (WorldNIC card header with the account total) listing its
  pockets: icon tile, name, balance, target progress bar. Add, edit, reorder, archive; "Pindah"
  and "Sesuaikan saldo" from each pocket.
- **Rencana:** "Bagi gaji" plans (edit, apply) and recurring bills (add, edit, archive).
- **Overview card on `/me`:** "Sisa bulan ini" (this month's income minus expense) and the next
  due bill, linking to `/me/money`.

**Amount input.** `inputMode="numeric"`, shown as `Rp 1.250.000` while typing. Accepts
`1250000`, `1.250.000`, `25rb`, `25k`, `1,5jt`, `1.5jt`. One pure parser with unit tests;
anything else is a validation error, never a guess.

## Other touch points

- `src/server/services/export-service.ts`: add the finance tables as a "Keuangan" group.
- `e2e/support` sweep: e2e rows use names starting `E2E ·` and are deleted in global teardown,
  like Career.
- `docs/PROJECT-STATUS.md`: add the domain.

## Testing

- Unit: amount parser and formatter; balance and month aggregation; transfer pairing; plan
  application (remainder, over-allocation rejected); bill period and due calculation including
  day 31 and yearly bills; target set-aside per month.
- Service-level: an id belonging to another user is rejected for every action that takes one.
- E2E (live DB, like Career): record an expense and see the pocket and month totals change; move
  between pockets across accounts; apply a plan and undo it; mark a bill paid; 360px audit of
  every tab and the Catat sheet.

## Delivery

1. **PR 1 — ledger:** schema + migration, seeding, accounts, pockets, categories, Catat
   (income/expense/transfer/adjustment), balances, Kantong and Transaksi tabs, sidebar entry,
   export.
2. **PR 2 — plans and targets:** Bagi gaji, pocket targets with progress and set-aside.
3. **PR 3 — bills and summary:** recurring bills, Ringkasan tab with the chart, Overview card.

Each PR: `pnpm check`, `pnpm build` (dev server stopped or a separate worktree), the e2e above,
and a 360px audit.

## Calls made while writing (owner can overrule)

- A pocket may go negative; it is flagged, not blocked.
- Plan items are fixed rupiah amounts, not percentages.
- Bills are monthly or yearly only.
- Adjustments are kept out of income and expense.
- The bill amount is a default, editable when recorded.

## Left to the builder

Icon choice per category and the sidebar icon, exact chart type for categories, empty-state copy,
how many low-balance pockets the summary shows, and the threshold for "menipis" (proposal: below
10% of the target, or below Rp 100.000 when the pocket has no target).
