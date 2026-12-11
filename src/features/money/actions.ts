"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/server/auth";
import { financeService } from "@/server/services/finance-service";
import { todayInUserTz } from "@/lib/timezone";
import type { ActionResult } from "@/types/action-result";
import type { MoneyOverview, TxnDto, TxnHistory } from "./types";
import {
  accountSchema,
  adjustSchema,
  idSchema,
  pocketSchema,
  recordTxnSchema,
  restoreTxnsSchema,
  transferSchema,
  txnFilterSchema,
  updatePocketSchema,
  updateTxnSchema,
} from "./schema";

const invalid = (issues: { message: string }[]) => ({ ok: false as const, error: issues[0]?.message ?? "Input tidak valid" });

function revalidateMoney() {
  revalidatePath("/me/money", "layout");
}

/** Runs a service write after the parse succeeded, then refreshes the money pages if it worked. */
async function write<T>(run: Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const result = await run;
  if (result.ok) revalidateMoney();
  return result;
}

export async function getMoneyOverview(): Promise<MoneyOverview> {
  const userId = await requireUserId();
  await financeService.ensureSetup(userId);
  return financeService.overview(userId);
}

export async function getTxnHistory(filter: unknown): Promise<TxnHistory> {
  const userId = await requireUserId();
  const parsed = txnFilterSchema.safeParse(filter);
  return financeService.history(userId, parsed.success ? parsed.data : {}, await todayInUserTz());
}

export async function getMoneyToday(): Promise<string> {
  await requireUserId();
  return todayInUserTz();
}

export async function recordTxn(input: unknown): Promise<ActionResult<TxnDto>> {
  const userId = await requireUserId();
  const parsed = recordTxnSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.record(userId, parsed.data));
}

export async function transferMoney(input: unknown): Promise<ActionResult<{ transferId: string }>> {
  const userId = await requireUserId();
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.transfer(userId, parsed.data));
}

export async function adjustBalance(input: unknown): Promise<ActionResult<TxnDto | null>> {
  const userId = await requireUserId();
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.adjust(userId, parsed.data));
}

export async function updateTxn(input: unknown): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = updateTxnSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.updateTxn(userId, parsed.data));
}

export async function deleteTxn(id: string): Promise<ActionResult<{ restore: TxnDto[] }>> {
  const userId = await requireUserId();
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Transaksi tidak valid" };
  return write(financeService.deleteTxn(userId, parsed.data.id));
}

export async function restoreTxns(rows: unknown): Promise<ActionResult<{ count: number }>> {
  const userId = await requireUserId();
  const parsed = restoreTxnsSchema.safeParse(rows);
  if (!parsed.success) return { ok: false, error: "Tidak bisa dikembalikan" };
  return write(financeService.restoreTxns(userId, parsed.data));
}

export async function addAccount(input: unknown): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.addAccount(userId, parsed.data));
}

export async function addPocket(input: unknown): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = pocketSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.addPocket(userId, parsed.data));
}

export async function updatePocket(input: unknown): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = updatePocketSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error.issues);
  return write(financeService.updatePocket(userId, parsed.data));
}

export async function archivePocket(id: string): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Kantong tidak valid" };
  return write(financeService.archivePocket(userId, parsed.data.id));
}

export async function archiveAccount(id: string): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  const parsed = idSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Rekening tidak valid" };
  return write(financeService.archiveAccount(userId, parsed.data.id));
}
