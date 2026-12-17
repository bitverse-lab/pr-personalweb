import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { financeRepository as repo, type NewTxn, type TxnPatch, type TxnQuery } from "@/server/repositories/finance-repository";
import type { DbExecutor } from "@/server/repositories/career-repository";
import type {
  AccountInput,
  AdjustInput,
  PocketInput,
  RecordTxnInput,
  TransferInput,
  TxnFilter,
  UpdatePocketInput,
  UpdateTxnInput,
} from "@/features/money/schema";
import type { MoneyOverview, TxnDayGroup, TxnDto, TxnHistory, TxnRowView } from "@/features/money/types";
import type { ActionResult } from "@/types/action-result";

const fail = (error: string) => ({ ok: false as const, error });

const DEFAULT_ACCOUNTS = ["BCA", "Jago"];
const DEFAULT_CATEGORIES = {
  expense: ["Makan", "Transport", "Tagihan", "Belanja", "Hiburan", "Kesehatan", "Lainnya"],
  income: ["Gaji", "Lainnya"],
} as const;
const CATEGORY_ICONS: Record<string, string> = {
  Makan: "coffee",
  Transport: "navigation",
  Tagihan: "file-text",
  Belanja: "shopping-bag",
  Hiburan: "film",
  Kesehatan: "heart",
  Gaji: "briefcase",
  Lainnya: "tag",
};

function toDto(r: {
  id: string;
  pocketId: string;
  kind: TxnDto["kind"];
  amount: number;
  date: string;
  categoryId: string | null;
  note: string | null;
  transferId: string | null;
  batchId: string | null;
}): TxnDto {
  return {
    id: r.id,
    pocketId: r.pocketId,
    kind: r.kind,
    amount: r.amount,
    date: r.date,
    categoryId: r.categoryId,
    note: r.note,
    transferId: r.transferId,
    batchId: r.batchId,
  };
}

/** A live pocket of this user, or the reason it cannot take money. */
async function pocketProblem(userId: string, id: string, tx: DbExecutor): Promise<string | null> {
  const pocket = await repo.findPocket(userId, id, tx);
  if (!pocket) return "Kantong tidak ditemukan";
  if (pocket.archivedAt) return "Kantong sudah diarsipkan";
  return null;
}

/**
 * An archived pocket holds 0 and is hidden, so its history is frozen: changing a row in it would move
 * money where no total shows it. Checks every pocket the rows touch (both sides of a move).
 */
async function frozenRows(userId: string, rows: { pocketId: string }[], tx: DbExecutor): Promise<string | null> {
  for (const pocketId of Array.from(new Set(rows.map((r) => r.pocketId)))) {
    const problem = await pocketProblem(userId, pocketId, tx);
    if (problem) return problem;
  }
  return null;
}

/** The category must be the owner's and of the same kind as the row (no "Gaji" on an expense). */
async function checkCategory(userId: string, kind: "income" | "expense", id: string | null | undefined, tx: DbExecutor) {
  if (!id) return null;
  const category = await repo.findCategory(userId, id, tx);
  if (!category) return "Kategori tidak ditemukan";
  if (category.kind !== kind) return "Kategori tidak cocok dengan jenis transaksi";
  return null;
}

/** "2026-12" → first and last day of that month. */
export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** Newest day first; income and expense totals ignore moves and corrections. */
export function groupByDay(rows: TxnRowView[]): TxnDayGroup[] {
  const days = new Map<string, TxnDayGroup>();
  for (const row of rows) {
    let day = days.get(row.date);
    if (!day) days.set(row.date, (day = { date: row.date, income: 0, expense: 0, rows: [] }));
    day.rows.push(row);
    if (row.kind === "income") day.income += row.amount;
    if (row.kind === "expense") day.expense += -row.amount;
  }
  return Array.from(days.values()).sort((a, b) => (a.date < b.date ? 1 : -1));
}

// Money writes that read a balance or a pocket's state before writing take the per-user lock first
// (record, transfer, adjust, archive*): under READ COMMITTED two parallel calls would otherwise both
// act on the same old state.
export const financeService = {
  /** First visit: BCA and Jago, each with its Utama pocket, plus the default categories. Safe to call on every load. */
  async ensureSetup(userId: string): Promise<void> {
    await db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      if ((await repo.countAccounts(userId, tx)) > 0) return;
      const accounts = await repo.insertAccounts(
        DEFAULT_ACCOUNTS.map((name, sort) => ({ userId, name, sort })),
        tx
      );
      await repo.insertPockets(
        accounts.map((a) => ({ userId, accountId: a.id, name: "Utama", icon: "wallet", tone: "blue" as const, isMain: true })),
        tx
      );
      await repo.insertCategories(
        (["expense", "income"] as const).flatMap((kind) =>
          DEFAULT_CATEGORIES[kind].map((name, sort) => ({ userId, kind, name, sort, icon: CATEGORY_ICONS[name] ?? "tag" }))
        ),
        tx
      );
    });
  },

  record(userId: string, input: RecordTxnInput): Promise<ActionResult<TxnDto>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      const problem = await pocketProblem(userId, input.pocketId, tx);
      if (problem) return fail(problem);
      const bad = await checkCategory(userId, input.kind, input.categoryId, tx);
      if (bad) return fail(bad);
      const [row] = await repo.insertTxns(
        [
          {
            userId,
            pocketId: input.pocketId,
            kind: input.kind,
            amount: input.kind === "expense" ? -input.amount : input.amount,
            date: input.date,
            categoryId: input.categoryId ?? null,
            note: input.note || null,
          },
        ],
        tx
      );
      return { ok: true, data: toDto(row) };
    });
  },

  transfer(userId: string, input: TransferInput): Promise<ActionResult<{ transferId: string }>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      for (const id of [input.fromPocketId, input.toPocketId]) {
        const problem = await pocketProblem(userId, id, tx);
        if (problem) return fail(problem);
      }
      const transferId = randomUUID();
      const base = { userId, kind: "transfer" as const, date: input.date, note: input.note || null, transferId };
      await repo.insertTxns(
        [
          { ...base, pocketId: input.fromPocketId, amount: -input.amount },
          { ...base, pocketId: input.toPocketId, amount: input.amount },
        ],
        tx
      );
      return { ok: true, data: { transferId } };
    });
  },

  /** Records the gap between the ledger and the bank app as one correction row; none when they agree. */
  adjust(userId: string, input: AdjustInput): Promise<ActionResult<TxnDto | null>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      const problem = await pocketProblem(userId, input.pocketId, tx);
      if (problem) return fail(problem);
      const delta = input.actualBalance - (await repo.pocketBalance(userId, input.pocketId, tx));
      if (delta === 0) return { ok: true, data: null };
      const [row] = await repo.insertTxns(
        [{ userId, pocketId: input.pocketId, kind: "adjustment", amount: delta, date: input.date, note: "Penyesuaian saldo" }],
        tx
      );
      return { ok: true, data: toDto(row) };
    });
  },

  /** Edits a row; for a move, both sides change together so the money still cancels out. */
  updateTxn(userId: string, input: UpdateTxnInput): Promise<ActionResult<{ id: string }>> {
    return db.transaction(async (tx) => {
      const txn = await repo.findTxn(userId, input.id, tx);
      if (!txn) return fail("Transaksi tidak ditemukan");
      let patches: TxnPatch[];
      if (txn.kind === "transfer") {
        if (!txn.transferId) return fail("Transaksi tidak ditemukan");
        const pair = await repo.txnsByTransfer(userId, txn.transferId, tx);
        patches = pair.map((row) => ({
          id: row.id,
          amount: Math.sign(row.amount) * input.amount,
          date: input.date,
          note: input.note || null,
        }));
      } else if (txn.kind === "adjustment") {
        patches = [{ id: txn.id, amount: Math.sign(txn.amount) * input.amount, date: input.date, note: input.note || null }];
      } else {
        const bad = await checkCategory(userId, txn.kind, input.categoryId, tx);
        if (bad) return fail(bad);
        patches = [
          {
            id: txn.id,
            amount: txn.kind === "expense" ? -input.amount : input.amount,
            date: input.date,
            categoryId: input.categoryId ?? null,
            note: input.note || null,
          },
        ];
      }
      const problem = await frozenRows(userId, txn.transferId ? await repo.txnsByTransfer(userId, txn.transferId, tx) : [txn], tx);
      if (problem) return fail(problem);
      await repo.updateTxns(userId, patches, tx);
      return { ok: true, data: { id: txn.id } };
    });
  },

  /** Deletes a row (both sides of a move) and hands the rows back so Undo can restore them exactly. */
  deleteTxn(userId: string, id: string): Promise<ActionResult<{ restore: TxnDto[] }>> {
    return db.transaction(async (tx) => {
      const txn = await repo.findTxn(userId, id, tx);
      if (!txn) return fail("Transaksi tidak ditemukan");
      const rows = txn.transferId ? await repo.txnsByTransfer(userId, txn.transferId, tx) : [txn];
      const problem = await frozenRows(userId, rows, tx);
      if (problem) return fail(problem);
      await repo.deleteTxns(
        userId,
        rows.map((r) => r.id),
        tx
      );
      return { ok: true, data: { restore: rows.map(toDto) } };
    });
  },

  /** Undo of a delete. Rows come from the browser, so every pocket and category is re-checked as the owner's. */
  restoreTxns(userId: string, rows: TxnDto[]): Promise<ActionResult<{ count: number }>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      // Undo twice (or from two tabs) would send ids that are back already: refuse instead of a key error.
      for (const row of rows) if (await repo.findTxn(userId, row.id, tx)) return fail("Sudah dikembalikan");
      const problem = await frozenRows(userId, rows, tx);
      if (problem) return fail(problem);
      const ownCategories = new Set<string>();
      for (const categoryId of Array.from(new Set(rows.flatMap((r) => (r.categoryId ? [r.categoryId] : []))))) {
        if (await repo.findCategory(userId, categoryId, tx)) ownCategories.add(categoryId);
      }
      const values: NewTxn[] = rows.map((r) => ({
        ...r,
        userId,
        categoryId: r.categoryId && ownCategories.has(r.categoryId) ? r.categoryId : null,
      }));
      await repo.insertTxns(values, tx);
      return { ok: true, data: { count: values.length } };
    });
  },

  addAccount(userId: string, input: AccountInput): Promise<ActionResult<{ id: string }>> {
    return db.transaction(async (tx) => {
      const [account] = await repo.insertAccounts([{ userId, name: input.name, sort: await repo.countAccounts(userId, tx) }], tx);
      await repo.insertPockets([{ userId, accountId: account.id, name: "Utama", icon: "wallet", tone: "blue", isMain: true }], tx);
      return { ok: true, data: { id: account.id } };
    });
  },

  addPocket(userId: string, input: PocketInput): Promise<ActionResult<{ id: string }>> {
    return db.transaction(async (tx) => {
      const account = await repo.findAccount(userId, input.accountId, tx);
      if (!account || account.archivedAt) return fail("Rekening tidak ditemukan");
      const [pocket] = await repo.insertPockets([{ userId, ...input }], tx);
      return { ok: true, data: { id: pocket.id } };
    });
  },

  async updatePocket(userId: string, input: UpdatePocketInput): Promise<ActionResult<{ id: string }>> {
    const row = await repo.updatePocket(userId, input.id, { name: input.name, icon: input.icon, tone: input.tone });
    return row ? { ok: true, data: { id: row.id } } : fail("Kantong tidak ditemukan");
  },

  archivePocket(userId: string, id: string): Promise<ActionResult<{ id: string }>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      const pocket = await repo.findPocket(userId, id, tx);
      if (!pocket) return fail("Kantong tidak ditemukan");
      if (pocket.isMain) return fail("Kantong Utama tidak bisa diarsipkan");
      if ((await repo.pocketBalance(userId, id, tx)) !== 0) return fail("Kosongkan kantong dulu");
      await repo.archivePocket(userId, id, tx);
      return { ok: true, data: { id } };
    });
  },

  archiveAccount(userId: string, id: string): Promise<ActionResult<{ id: string }>> {
    return db.transaction(async (tx) => {
      await repo.lockUser(userId, tx);
      const account = await repo.findAccount(userId, id, tx);
      if (!account) return fail("Rekening tidak ditemukan");
      const balances = await repo.accountPocketBalances(userId, id, tx);
      if (balances.some((b) => b !== 0)) return fail("Kosongkan semua kantong di rekening ini dulu");
      await repo.archiveAccount(userId, id, tx);
      return { ok: true, data: { id } };
    });
  },

  async overview(userId: string): Promise<MoneyOverview> {
    const [accounts, pockets, balances, categories] = await Promise.all([
      repo.listAccounts(userId),
      repo.listPockets(userId),
      repo.balances(userId),
      repo.listCategories(userId),
    ]);
    const views = accounts.map((a) => {
      const own = pockets
        .filter((p) => p.accountId === a.id)
        .map((p) => ({
          id: p.id,
          accountId: p.accountId,
          name: p.name,
          icon: p.icon,
          tone: p.tone,
          isMain: p.isMain,
          balance: balances.get(p.id) ?? 0,
          targetAmount: p.targetAmount,
          targetDate: p.targetDate,
        }));
      return { id: a.id, name: a.name, total: own.reduce((s, p) => s + p.balance, 0), pockets: own };
    });
    return {
      accounts: views,
      total: views.reduce((s, a) => s + a.total, 0),
      categories: categories.map((c) => ({ id: c.id, kind: c.kind, name: c.name, icon: c.icon })),
    };
  },

  async history(userId: string, filter: TxnFilter, today: string): Promise<TxnHistory> {
    const month = filter.month ?? today.slice(0, 7);
    const query: TxnQuery = { ...monthBounds(month), ...filter };
    const rows = await repo.listTxns(userId, query);
    const views: TxnRowView[] = rows.map((r) => ({
      ...toDto(r.txn),
      pocketName: r.pocketName,
      accountName: r.accountName,
      categoryName: r.categoryName,
      counterpart: r.counterPocketName && r.counterAccountName ? { pocketName: r.counterPocketName, accountName: r.counterAccountName } : null,
    }));
    const days = groupByDay(views);
    return {
      month,
      days,
      income: days.reduce((s, d) => s + d.income, 0),
      expense: days.reduce((s, d) => s + d.expense, 0),
    };
  },
};
