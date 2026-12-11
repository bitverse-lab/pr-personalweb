import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { financeAccounts, financeCategories, financePockets, financeTxns } from "@/db/schema";
import type { DbExecutor } from "./career-repository";

export type NewTxn = typeof financeTxns.$inferInsert;
export type NewAccount = typeof financeAccounts.$inferInsert;
export type NewPocket = typeof financePockets.$inferInsert;
export type NewCategory = typeof financeCategories.$inferInsert;
export interface TxnPatch {
  id: string;
  amount: number;
  date: string;
  categoryId?: string | null;
  note?: string | null;
}
export interface TxnQuery {
  from: string;
  to: string;
  accountId?: string;
  pocketId?: string;
  categoryId?: string;
  kind?: (typeof financeTxns.$inferSelect)["kind"];
  q?: string;
}

const counterTxn = alias(financeTxns, "counter_txn");
const counterPocket = alias(financePockets, "counter_pocket");
const counterAccount = alias(financeAccounts, "counter_account");

// Every query is scoped by userId: a foreign key alone does not prove the row is the owner's.
export const financeRepository = {
  /** Serialises first-visit setup per user so two parallel page loads cannot seed twice. */
  async lockUser(userId: string, dbx: DbExecutor) {
    await dbx.execute(sql`select pg_advisory_xact_lock(hashtext(${`finance:${userId}`}))`);
  },

  async countAccounts(userId: string, dbx: DbExecutor = db) {
    const [row] = await dbx.select({ n: sql<number>`count(*)::int` }).from(financeAccounts).where(eq(financeAccounts.userId, userId));
    return row?.n ?? 0;
  },

  findPocket(userId: string, id: string, dbx: DbExecutor = db) {
    return dbx.query.financePockets.findFirst({ where: and(eq(financePockets.userId, userId), eq(financePockets.id, id)) });
  },

  findAccount(userId: string, id: string, dbx: DbExecutor = db) {
    return dbx.query.financeAccounts.findFirst({ where: and(eq(financeAccounts.userId, userId), eq(financeAccounts.id, id)) });
  },

  findCategory(userId: string, id: string, dbx: DbExecutor = db) {
    return dbx.query.financeCategories.findFirst({ where: and(eq(financeCategories.userId, userId), eq(financeCategories.id, id)) });
  },

  findTxn(userId: string, id: string, dbx: DbExecutor = db) {
    return dbx.query.financeTxns.findFirst({ where: and(eq(financeTxns.userId, userId), eq(financeTxns.id, id)) });
  },

  /** Both sides of a move, source (negative) first. */
  txnsByTransfer(userId: string, transferId: string, dbx: DbExecutor = db) {
    return dbx
      .select()
      .from(financeTxns)
      .where(and(eq(financeTxns.userId, userId), eq(financeTxns.transferId, transferId)))
      .orderBy(asc(financeTxns.amount));
  },

  insertTxns(rows: NewTxn[], dbx: DbExecutor) {
    return dbx.insert(financeTxns).values(rows).returning();
  },

  async updateTxns(userId: string, patches: TxnPatch[], dbx: DbExecutor) {
    for (const { id, ...patch } of patches) {
      await dbx.update(financeTxns).set(patch).where(and(eq(financeTxns.userId, userId), eq(financeTxns.id, id)));
    }
  },

  async deleteTxns(userId: string, ids: string[], dbx: DbExecutor) {
    await dbx.delete(financeTxns).where(and(eq(financeTxns.userId, userId), inArray(financeTxns.id, ids)));
  },

  async pocketBalance(userId: string, pocketId: string, dbx: DbExecutor = db) {
    const [row] = await dbx
      .select({ sum: sql<string>`coalesce(sum(${financeTxns.amount}), 0)` })
      .from(financeTxns)
      .where(and(eq(financeTxns.userId, userId), eq(financeTxns.pocketId, pocketId)));
    return Number(row?.sum ?? 0);
  },

  /** Balance of every live pocket in one account. */
  async accountPocketBalances(userId: string, accountId: string, dbx: DbExecutor = db) {
    const rows = await dbx
      .select({ sum: sql<string>`coalesce(sum(${financeTxns.amount}), 0)` })
      .from(financePockets)
      .leftJoin(financeTxns, and(eq(financeTxns.pocketId, financePockets.id), eq(financeTxns.userId, userId)))
      .where(and(eq(financePockets.userId, userId), eq(financePockets.accountId, accountId), isNull(financePockets.archivedAt)))
      .groupBy(financePockets.id);
    return rows.map((r) => Number(r.sum));
  },

  async balances(userId: string) {
    const rows = await db
      .select({ pocketId: financeTxns.pocketId, sum: sql<string>`sum(${financeTxns.amount})` })
      .from(financeTxns)
      .where(eq(financeTxns.userId, userId))
      .groupBy(financeTxns.pocketId);
    return new Map(rows.map((r) => [r.pocketId, Number(r.sum)]));
  },

  listAccounts(userId: string) {
    return db
      .select()
      .from(financeAccounts)
      .where(and(eq(financeAccounts.userId, userId), isNull(financeAccounts.archivedAt)))
      .orderBy(asc(financeAccounts.sort), asc(financeAccounts.createdAt));
  },

  listPockets(userId: string) {
    return db
      .select()
      .from(financePockets)
      .where(and(eq(financePockets.userId, userId), isNull(financePockets.archivedAt)))
      .orderBy(desc(financePockets.isMain), asc(financePockets.sort), asc(financePockets.createdAt));
  },

  listCategories(userId: string) {
    return db
      .select()
      .from(financeCategories)
      .where(and(eq(financeCategories.userId, userId), isNull(financeCategories.archivedAt)))
      .orderBy(asc(financeCategories.kind), asc(financeCategories.sort));
  },

  /** Ledger rows with their pocket, account, category and, for a move, the other side's names. */
  listTxns(userId: string, f: TxnQuery) {
    return db
      .select({
        txn: financeTxns,
        pocketName: financePockets.name,
        accountName: financeAccounts.name,
        categoryName: financeCategories.name,
        counterPocketName: counterPocket.name,
        counterAccountName: counterAccount.name,
      })
      .from(financeTxns)
      .innerJoin(financePockets, eq(financePockets.id, financeTxns.pocketId))
      .innerJoin(financeAccounts, eq(financeAccounts.id, financePockets.accountId))
      .leftJoin(financeCategories, eq(financeCategories.id, financeTxns.categoryId))
      .leftJoin(
        counterTxn,
        and(eq(counterTxn.transferId, financeTxns.transferId), ne(counterTxn.id, financeTxns.id), eq(counterTxn.userId, userId))
      )
      .leftJoin(counterPocket, eq(counterPocket.id, counterTxn.pocketId))
      .leftJoin(counterAccount, eq(counterAccount.id, counterPocket.accountId))
      .where(
        and(
          eq(financeTxns.userId, userId),
          gte(financeTxns.date, f.from),
          lte(financeTxns.date, f.to),
          f.accountId ? eq(financePockets.accountId, f.accountId) : undefined,
          f.pocketId ? eq(financeTxns.pocketId, f.pocketId) : undefined,
          f.categoryId ? eq(financeTxns.categoryId, f.categoryId) : undefined,
          f.kind ? eq(financeTxns.kind, f.kind) : undefined,
          f.q ? ilike(financeTxns.note, `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`) : undefined
        )
      )
      .orderBy(desc(financeTxns.date), desc(financeTxns.createdAt));
  },

  insertAccounts(rows: NewAccount[], dbx: DbExecutor) {
    return dbx.insert(financeAccounts).values(rows).returning();
  },

  insertPockets(rows: NewPocket[], dbx: DbExecutor) {
    return dbx.insert(financePockets).values(rows).returning();
  },

  insertCategories(rows: NewCategory[], dbx: DbExecutor) {
    return dbx.insert(financeCategories).values(rows).returning();
  },

  async updatePocket(userId: string, id: string, patch: Pick<NewPocket, "name" | "icon" | "tone">, dbx: DbExecutor = db) {
    const [row] = await dbx
      .update(financePockets)
      .set(patch)
      .where(and(eq(financePockets.userId, userId), eq(financePockets.id, id)))
      .returning();
    return row;
  },

  async archivePocket(userId: string, id: string, dbx: DbExecutor = db) {
    await dbx
      .update(financePockets)
      .set({ archivedAt: new Date() })
      .where(and(eq(financePockets.userId, userId), eq(financePockets.id, id)));
  },

  /** Archives the account and its pockets together, so no live pocket points at a hidden account. */
  async archiveAccount(userId: string, id: string, dbx: DbExecutor = db) {
    const now = new Date();
    await dbx
      .update(financePockets)
      .set({ archivedAt: now })
      .where(and(eq(financePockets.userId, userId), eq(financePockets.accountId, id), isNull(financePockets.archivedAt)));
    await dbx.update(financeAccounts).set({ archivedAt: now }).where(and(eq(financeAccounts.userId, userId), eq(financeAccounts.id, id)));
  },
};
