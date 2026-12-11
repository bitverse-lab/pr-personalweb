// Pure types shared by the server and client components (no server imports here).
import type { CategoryKind, TxnKind } from "@/db/schema/finance";
import type { StatTone } from "@/components/me/StatCard";

export type { CategoryKind, TxnKind };

/** One ledger row as it leaves the server; also what Undo sends back to restore a deletion. */
export interface TxnDto {
  id: string;
  pocketId: string;
  kind: TxnKind;
  amount: number;
  date: string;
  categoryId: string | null;
  note: string | null;
  transferId: string | null;
  batchId: string | null;
}

export interface PocketView {
  id: string;
  accountId: string;
  name: string;
  icon: string;
  tone: StatTone;
  isMain: boolean;
  balance: number;
  targetAmount: number | null;
  targetDate: string | null;
}

export interface AccountView {
  id: string;
  name: string;
  total: number;
  pockets: PocketView[];
}

export interface CategoryView {
  id: string;
  kind: CategoryKind;
  name: string;
  icon: string;
}

export interface MoneyOverview {
  accounts: AccountView[];
  total: number;
  categories: CategoryView[];
}

export interface TxnRowView extends TxnDto {
  pocketName: string;
  accountName: string;
  categoryName: string | null;
  /** The other side of a move: where the money came from or went to. */
  counterpart: { pocketName: string; accountName: string } | null;
}

export interface TxnDayGroup {
  date: string;
  /** Only income and expense rows count; moves and corrections are not money in or out. */
  income: number;
  expense: number;
  rows: TxnRowView[];
}

export interface TxnHistory {
  month: string;
  days: TxnDayGroup[];
  income: number;
  expense: number;
}
