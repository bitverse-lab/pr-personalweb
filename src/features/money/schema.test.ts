import { expect, test } from "vitest";
import { MAX_AMOUNT } from "./amount";
import { pocketSchema, recordTxnSchema, restoreTxnsSchema, transferSchema, txnFilterSchema } from "./schema";

const A = "8c8a2f8e-1b1a-4c3d-9e2f-0a1b2c3d4e5f";
const B = "9d9b3f9f-2c2b-4d4e-8f3a-1b2c3d4e5f6a";
const record = { kind: "expense", pocketId: A, amount: 25_000, date: "2026-12-11" };

test("a valid expense passes", () => {
  expect(recordTxnSchema.safeParse(record).success).toBe(true);
});

test("an amount of 0 is refused", () => {
  expect(recordTxnSchema.safeParse({ ...record, amount: 0 }).success).toBe(false);
});

test("an amount over the cap is refused", () => {
  expect(recordTxnSchema.safeParse({ ...record, amount: MAX_AMOUNT + 1 }).success).toBe(false);
});

test("an impossible date is refused", () => {
  expect(recordTxnSchema.safeParse({ ...record, date: "2026-13-01" }).success).toBe(false);
});

test("a move into the same pocket is refused with a message", () => {
  const r = transferSchema.safeParse({ fromPocketId: A, toPocketId: A, amount: 100_000, date: "2026-12-11" });
  expect(r.success).toBe(false);
  expect(r.error?.issues[0]?.message).toBe("Kantong asal dan tujuan sama");
  expect(transferSchema.safeParse({ fromPocketId: A, toPocketId: B, amount: 100_000, date: "2026-12-11" }).success).toBe(true);
});

test("a pocket tone must be a palette name, never a hex colour", () => {
  expect(pocketSchema.safeParse({ accountId: A, name: "Makan", icon: "coffee", tone: "#ff0000" }).success).toBe(false);
  expect(pocketSchema.safeParse({ accountId: A, name: "Makan", icon: "coffee", tone: "green" }).success).toBe(true);
});

test("the history filter takes a YYYY-MM month", () => {
  expect(txnFilterSchema.safeParse({ month: "2026-12" }).success).toBe(true);
  expect(txnFilterSchema.safeParse({ month: "12-2026" }).success).toBe(false);
});

const row = { id: A, pocketId: A, kind: "transfer", amount: -100_000, date: "2026-12-11", categoryId: null, note: null, transferId: B, batchId: null };

test("an undo of a move must bring back both sides, cancelling out", () => {
  expect(restoreTxnsSchema.safeParse([row]).success).toBe(false);
  expect(restoreTxnsSchema.safeParse([row, { ...row, id: B, pocketId: B, amount: 90_000 }]).success).toBe(false);
  expect(restoreTxnsSchema.safeParse([row, { ...row, id: B, pocketId: B, amount: 100_000 }]).success).toBe(true);
});
