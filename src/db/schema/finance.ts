import { sql } from "drizzle-orm";
import { bigint, boolean, check, date, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { StatTone } from "@/components/me/StatCard";
import { users } from "./auth";

export type TxnKind = "income" | "expense" | "transfer" | "adjustment";
export type CategoryKind = "expense" | "income";

const userRef = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

// Whole rupiah. bigint so a large balance never overflows; "number" mode is exact up to 2^53.
const rupiah = (name: string) => bigint(name, { mode: "number" });

export const financeAccounts = pgTable("finance_account", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const financePockets = pgTable(
  "finance_pocket",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => financeAccounts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon").notNull().default("wallet"),
    tone: text("tone").$type<StatTone>().notNull().default("blue"),
    // Each account's "Utama": where money lands before it is split.
    isMain: boolean("is_main").notNull().default(false),
    targetAmount: rupiah("target_amount"),
    targetDate: date("target_date", { mode: "string" }),
    sort: integer("sort").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("finance_pocket_one_main_idx").on(t.accountId).where(sql`${t.isMain}`), index("finance_pocket_user_idx").on(t.userId)]
);

export const financeCategories = pgTable("finance_category", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: userRef(),
  kind: text("kind").$type<CategoryKind>().notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("tag"),
  sort: integer("sort").notNull().default(0),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * The ledger. One row per pocket movement, signed: balances are sum(amount), never stored.
 * A transfer is two rows sharing transfer_id (minus at the source, plus at the destination).
 */
export const financeTxns = pgTable(
  "finance_txn",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    // restrict: a pocket with history is archived, never deleted out from under its rows.
    pocketId: uuid("pocket_id")
      .notNull()
      .references(() => financePockets.id, { onDelete: "restrict" }),
    kind: text("kind").$type<TxnKind>().notNull(),
    amount: rupiah("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    categoryId: uuid("category_id").references(() => financeCategories.id, { onDelete: "set null" }),
    note: text("note"),
    transferId: uuid("transfer_id"),
    // Rows written together by one action (a salary split), so one Undo removes exactly them.
    batchId: uuid("batch_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("finance_txn_user_pocket_date_idx").on(t.userId, t.pocketId, t.date),
    index("finance_txn_user_date_idx").on(t.userId, t.date),
    index("finance_txn_transfer_idx").on(t.transferId),
    index("finance_txn_batch_idx").on(t.batchId),
    check("finance_txn_amount_nonzero", sql`${t.amount} <> 0`),
    check("finance_txn_income_positive", sql`${t.kind} <> 'income' or ${t.amount} > 0`),
    check("finance_txn_expense_negative", sql`${t.kind} <> 'expense' or ${t.amount} < 0`),
    check("finance_txn_transfer_paired", sql`${t.kind} <> 'transfer' or ${t.transferId} is not null`),
  ]
);
