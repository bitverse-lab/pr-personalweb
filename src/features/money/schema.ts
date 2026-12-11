import { z } from "zod";
import type { StatTone } from "@/components/me/StatCard";
import { MAX_AMOUNT } from "./amount";

export const POCKET_TONES = ["blue", "info", "red", "green", "yellow", "orange", "purple", "lime", "slate"] as const satisfies readonly StatTone[];

const id = z.uuid();
const date = z.iso.date("Tanggal tidak valid");
const amount = z.number().int("Jumlah harus rupiah bulat").min(1, "Jumlah harus lebih dari 0").max(MAX_AMOUNT, "Jumlah terlalu besar");
const note = z.string().trim().max(500, "Catatan terlalu panjang").nullish();
const name = z.string().trim().min(1, "Nama wajib diisi").max(40, "Nama maksimal 40 karakter");

export const recordTxnSchema = z.object({
  kind: z.enum(["income", "expense"]),
  pocketId: id,
  amount,
  date,
  categoryId: id.nullish(),
  note,
});
export type RecordTxnInput = z.infer<typeof recordTxnSchema>;

export const transferSchema = z
  .object({ fromPocketId: id, toPocketId: id, amount, date, note })
  .refine((v) => v.fromPocketId !== v.toPocketId, { message: "Kantong asal dan tujuan sama", path: ["toPocketId"] });
export type TransferInput = z.infer<typeof transferSchema>;

export const adjustSchema = z.object({
  pocketId: id,
  actualBalance: z.number().int("Saldo harus rupiah bulat").min(0, "Saldo tidak boleh minus").max(MAX_AMOUNT, "Saldo terlalu besar"),
  date,
});
export type AdjustInput = z.infer<typeof adjustSchema>;

/** `amount` is the size of the movement; the service puts the sign back from the row's kind. */
export const updateTxnSchema = z.object({ id, amount, date, categoryId: id.nullish(), note });
export type UpdateTxnInput = z.infer<typeof updateTxnSchema>;

export const pocketSchema = z.object({ accountId: id, name, icon: z.string().trim().min(1).max(40), tone: z.enum(POCKET_TONES) });
export type PocketInput = z.infer<typeof pocketSchema>;

export const updatePocketSchema = pocketSchema.omit({ accountId: true }).extend({ id });
export type UpdatePocketInput = z.infer<typeof updatePocketSchema>;

export const accountSchema = z.object({ name });
export type AccountInput = z.infer<typeof accountSchema>;

export const idSchema = z.object({ id });

export const txnFilterSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Bulan tidak valid").optional(),
  accountId: id.optional(),
  pocketId: id.optional(),
  categoryId: id.optional(),
  kind: z.enum(["income", "expense", "transfer", "adjustment"]).optional(),
  q: z.string().trim().max(100).optional(),
});
export type TxnFilter = z.infer<typeof txnFilterSchema>;

/** Rows handed back by a delete, sent again by Undo. They come from the browser, so they are validated like any input. */
export const restoreTxnsSchema = z
  .array(
    z.object({
      id,
      pocketId: id,
      kind: z.enum(["income", "expense", "transfer", "adjustment"]),
      amount: z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT).refine((n) => n !== 0),
      date,
      categoryId: id.nullable(),
      note: z.string().max(500).nullable(),
      transferId: id.nullable(),
      batchId: id.nullable(),
    })
  )
  .min(1)
  .max(2)
  // A move comes back whole or not at all: two rows, one transfer id, amounts that cancel out.
  .refine(
    (rows) =>
      !rows.some((r) => r.kind === "transfer") ||
      (rows.length === 2 && rows.every((r) => r.kind === "transfer" && r.transferId === rows[0].transferId) && rows[0].amount + rows[1].amount === 0),
    { message: "Tidak bisa dikembalikan" }
  );
