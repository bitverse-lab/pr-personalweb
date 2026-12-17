import { beforeEach, expect, test, vi, type Mock } from "vitest";

const TX = { tx: true };
vi.mock("@/db", () => ({ db: { transaction: async (fn: (tx: unknown) => unknown) => fn(TX) } }));
vi.mock("@/server/repositories/finance-repository", () => ({
  financeRepository: {
    lockUser: vi.fn(),
    findPocket: vi.fn(),
    findAccount: vi.fn(),
    findCategory: vi.fn(),
    findTxn: vi.fn(),
    txnsByTransfer: vi.fn(),
    insertTxns: vi.fn(),
    updateTxns: vi.fn(),
    deleteTxns: vi.fn(),
    pocketBalance: vi.fn(),
    accountPocketBalances: vi.fn(),
    countAccounts: vi.fn(),
    insertAccounts: vi.fn(),
    insertPockets: vi.fn(),
    insertCategories: vi.fn(),
    archivePocket: vi.fn(),
    archiveAccount: vi.fn(),
    updatePocket: vi.fn(),
  },
}));

import { financeRepository as repo } from "@/server/repositories/finance-repository";
import { financeService, groupByDay, monthBounds } from "./finance-service";

// Plain mocks: the real methods return Drizzle query builders, which these tests never need.
const r = repo as unknown as Record<keyof typeof repo, Mock>;
type Row = Record<string, unknown>;
const U = "owner-1";
const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const ACC = "33333333-3333-4333-8333-333333333333";
const CAT = "44444444-4444-4444-8444-444444444444";
const pocket = (id: string, extra: object = {}) => ({ id, userId: U, accountId: ACC, isMain: false, archivedAt: null, ...extra });
const day = "2026-12-11";

beforeEach(() => {
  vi.clearAllMocks();
  r.findTxn.mockResolvedValue(undefined); // clearAllMocks keeps implementations; Undo reads findTxn
  r.insertTxns.mockImplementation(async (rows: Row[]) => rows.map((row: Row, i: number) => ({ id: `t${i}`, ...row })) as never);
});

test("record refuses a pocket that is not the owner's, and writes nothing", async () => {
  r.findPocket.mockResolvedValue(undefined);
  const res = await financeService.record(U, { kind: "expense", pocketId: P1, amount: 25_000, date: day });
  expect(res.ok).toBe(false);
  expect(r.findPocket).toHaveBeenCalledWith(U, P1, TX);
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("record refuses an archived pocket", async () => {
  r.findPocket.mockResolvedValue(pocket(P1, { archivedAt: new Date() }) as never);
  const res = await financeService.record(U, { kind: "expense", pocketId: P1, amount: 25_000, date: day });
  expect(res).toEqual({ ok: false, error: "Kantong sudah diarsipkan" });
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("an expense is written as one negative row", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  const res = await financeService.record(U, { kind: "expense", pocketId: P1, amount: 25_000, date: day });
  expect(res.ok).toBe(true);
  expect(r.insertTxns).toHaveBeenCalledTimes(1);
  const [rows] = r.insertTxns.mock.calls[0];
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ userId: U, pocketId: P1, kind: "expense", amount: -25_000, date: day });
});

test("an income category cannot label an expense", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.findCategory.mockResolvedValue({ id: CAT, userId: U, kind: "income" } as never);
  const res = await financeService.record(U, { kind: "expense", pocketId: P1, amount: 25_000, date: day, categoryId: CAT });
  expect(res.ok).toBe(false);
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("a move across accounts is one write of two rows that cancel out", async () => {
  r.findPocket.mockImplementation(async (_u, id) => pocket(id, { accountId: id === P1 ? ACC : "other-acc" }) as never);
  const res = await financeService.transfer(U, { fromPocketId: P1, toPocketId: P2, amount: 100_000, date: day });
  expect(res.ok).toBe(true);
  expect(r.insertTxns).toHaveBeenCalledTimes(1);
  const [rows] = r.insertTxns.mock.calls[0];
  expect(rows.map((x: Row) => [x.pocketId, x.amount, x.kind])).toEqual([
    [P1, -100_000, "transfer"],
    [P2, 100_000, "transfer"],
  ]);
  expect(rows[0].transferId).toBeTruthy();
  expect(rows[0].transferId).toBe(rows[1].transferId);
  expect(rows[0].date).toBe(rows[1].date);
});

test("a move into another user's pocket is refused, and writes nothing", async () => {
  r.findPocket.mockImplementation(async (_u, id) => (id === P1 ? (pocket(P1) as never) : undefined));
  const res = await financeService.transfer(U, { fromPocketId: P1, toPocketId: P2, amount: 100_000, date: day });
  expect(res.ok).toBe(false);
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("a balance correction writes only the difference", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.pocketBalance.mockResolvedValue(50_000);
  const res = await financeService.adjust(U, { pocketId: P1, actualBalance: 80_000, date: day });
  expect(res.ok).toBe(true);
  expect(r.insertTxns.mock.calls[0][0]).toEqual([expect.objectContaining({ kind: "adjustment", amount: 30_000, pocketId: P1 })]);
});

test("a balance that already matches writes nothing", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.pocketBalance.mockResolvedValue(80_000);
  const res = await financeService.adjust(U, { pocketId: P1, actualBalance: 80_000, date: day });
  expect(res).toEqual({ ok: true, data: null });
  expect(r.insertTxns).not.toHaveBeenCalled();
});

// Two parallel calls would both read the same old balance or pocket state without the lock.
test("writes that read state first take the user lock before reading", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.findAccount.mockResolvedValue({ id: ACC, userId: U, archivedAt: null } as never);
  r.pocketBalance.mockResolvedValue(0);
  r.accountPocketBalances.mockResolvedValue([0]);
  const runs: [string, () => Promise<unknown>, Mock][] = [
    ["adjust", () => financeService.adjust(U, { pocketId: P1, actualBalance: 1, date: day }), r.pocketBalance],
    ["archivePocket", () => financeService.archivePocket(U, P1), r.findPocket],
    ["archiveAccount", () => financeService.archiveAccount(U, ACC), r.findAccount],
    ["record", () => financeService.record(U, { kind: "expense", pocketId: P1, amount: 1, date: day }), r.findPocket],
    ["transfer", () => financeService.transfer(U, { fromPocketId: P1, toPocketId: P2, amount: 1, date: day }), r.findPocket],
  ];
  for (const [name, run, firstRead] of runs) {
    vi.clearAllMocks();
    r.insertTxns.mockImplementation(async (rows: Row[]) => rows.map((row: Row, i: number) => ({ id: `t${i}`, ...row })) as never);
    await run();
    expect(r.lockUser, name).toHaveBeenCalledWith(U, TX);
    expect(r.lockUser.mock.invocationCallOrder[0], name).toBeLessThan(firstRead.mock.invocationCallOrder[0]);
  }
});

const transferPair = [
  { id: "a", userId: U, pocketId: P1, kind: "transfer", amount: -100_000, date: day, transferId: "x", categoryId: null, note: null, batchId: null },
  { id: "b", userId: U, pocketId: P2, kind: "transfer", amount: 100_000, date: day, transferId: "x", categoryId: null, note: null, batchId: null },
];

test("editing one side of a move edits both sides", async () => {
  r.findTxn.mockResolvedValue(transferPair[1] as never);
  r.txnsByTransfer.mockResolvedValue(transferPair as never);
  r.updateTxns.mockResolvedValue(undefined as never);
  const res = await financeService.updateTxn(U, { id: "b", amount: 70_000, date: "2026-12-10" });
  expect(res.ok).toBe(true);
  const [user, patches] = r.updateTxns.mock.calls[0];
  expect(user).toBe(U);
  expect(patches).toEqual([
    expect.objectContaining({ id: "a", amount: -70_000, date: "2026-12-10" }),
    expect.objectContaining({ id: "b", amount: 70_000, date: "2026-12-10" }),
  ]);
});

test("deleting one side of a move deletes both and hands back both for Undo", async () => {
  r.findTxn.mockResolvedValue(transferPair[0] as never);
  r.txnsByTransfer.mockResolvedValue(transferPair as never);
  const res = await financeService.deleteTxn(U, "a");
  expect(r.deleteTxns).toHaveBeenCalledWith(U, ["a", "b"], TX);
  expect(res.ok && res.data.restore.map((x) => x.id)).toEqual(["a", "b"]);
});

test("a pocket with money in it cannot be archived", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.pocketBalance.mockResolvedValue(5_000);
  expect(await financeService.archivePocket(U, P1)).toEqual({ ok: false, error: "Kosongkan kantong dulu" });
  expect(r.archivePocket).not.toHaveBeenCalled();
});

test("the main pocket cannot be archived", async () => {
  r.findPocket.mockResolvedValue(pocket(P1, { isMain: true }) as never);
  r.pocketBalance.mockResolvedValue(0);
  expect(await financeService.archivePocket(U, P1)).toEqual({ ok: false, error: "Kantong Utama tidak bisa diarsipkan" });
});

test("an account with any money left cannot be archived", async () => {
  r.findAccount.mockResolvedValue({ id: ACC, userId: U, archivedAt: null } as never);
  r.accountPocketBalances.mockResolvedValue([0, 12_000] as never);
  const res = await financeService.archiveAccount(U, ACC);
  expect(res.ok).toBe(false);
  expect(r.archiveAccount).not.toHaveBeenCalled();
});

test("first visit seeds BCA and Jago, each with Utama, and the default categories", async () => {
  r.countAccounts.mockResolvedValue(0);
  r.insertAccounts.mockImplementation(async (rows: Row[]) => rows.map((x: Row, i: number) => ({ id: `acc${i}`, ...x })) as never);
  await financeService.ensureSetup(U);
  expect(r.lockUser).toHaveBeenCalledWith(U, TX);
  expect(r.insertAccounts.mock.calls[0][0].map((a: Row) => a.name)).toEqual(["BCA", "Jago"]);
  expect(r.insertPockets.mock.calls[0][0]).toEqual([
    expect.objectContaining({ accountId: "acc0", name: "Utama", isMain: true, userId: U }),
    expect.objectContaining({ accountId: "acc1", name: "Utama", isMain: true, userId: U }),
  ]);
  const cats = r.insertCategories.mock.calls[0][0];
  expect(cats.filter((c: Row) => c.kind === "expense").map((c: Row) => c.name)).toEqual(["Makan", "Transport", "Tagihan", "Belanja", "Hiburan", "Kesehatan", "Lainnya"]);
  expect(cats.filter((c: Row) => c.kind === "income").map((c: Row) => c.name)).toEqual(["Gaji", "Lainnya"]);
});

test("setup does nothing once accounts exist", async () => {
  r.countAccounts.mockResolvedValue(2);
  await financeService.ensureSetup(U);
  expect(r.insertAccounts).not.toHaveBeenCalled();
});

test("monthBounds covers the whole month, leap February included", () => {
  expect(monthBounds("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  expect(monthBounds("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
});

test("day totals count income and expense only, never moves or corrections", () => {
  const row = (date: string, kind: "income" | "expense" | "transfer" | "adjustment", amount: number) =>
    ({ id: `${date}${kind}${amount}`, pocketId: P1, kind, amount, date, categoryId: null, note: null, transferId: null, batchId: null, pocketName: "Utama", accountName: "BCA", categoryName: null, counterpart: null });
  const days = groupByDay([
    row("2026-12-10", "expense", -25_000),
    row("2026-12-11", "income", 8_000_000),
    row("2026-12-11", "transfer", -100_000),
    row("2026-12-11", "adjustment", 30_000),
  ]);
  expect(days.map((d) => [d.date, d.income, d.expense, d.rows.length])).toEqual([
    ["2026-12-11", 8_000_000, 0, 3],
    ["2026-12-10", 0, 25_000, 1],
  ]);
});

// --- Archived pockets hold 0 and stay frozen: history in them cannot be edited, deleted or restored ---

test("a row in an archived pocket cannot be edited", async () => {
  r.findTxn.mockResolvedValue({ ...transferPair[0], kind: "expense", transferId: null } as never);
  r.findPocket.mockResolvedValue(pocket(P1, { archivedAt: new Date() }) as never);
  expect(await financeService.updateTxn(U, { id: "a", amount: 5_000, date: day })).toEqual({ ok: false, error: "Kantong sudah diarsipkan" });
  expect(r.updateTxns).not.toHaveBeenCalled();
});

test("a move whose other side sits in an archived pocket cannot be deleted", async () => {
  r.findTxn.mockResolvedValue(transferPair[0] as never);
  r.txnsByTransfer.mockResolvedValue(transferPair as never);
  r.findPocket.mockImplementation(async (_u, id) => pocket(id, id === P2 ? { archivedAt: new Date() } : {}) as never);
  expect(await financeService.deleteTxn(U, "a")).toEqual({ ok: false, error: "Kantong sudah diarsipkan" });
  expect(r.deleteTxns).not.toHaveBeenCalled();
});

test("Undo cannot put money back into an archived pocket", async () => {
  r.findPocket.mockResolvedValue(pocket(P1, { archivedAt: new Date() }) as never);
  expect(await financeService.restoreTxns(U, [{ ...transferPair[0], kind: "expense", transferId: null }] as never)).toEqual({ ok: false, error: "Kantong sudah diarsipkan" });
  expect(r.insertTxns).not.toHaveBeenCalled();
});

// --- Every action that takes an id refuses one that is not the owner's, and writes nothing ---

test("updateTxn refuses a row that is not the owner's", async () => {
  r.findTxn.mockResolvedValue(undefined);
  expect((await financeService.updateTxn(U, { id: "x", amount: 5_000, date: day })).ok).toBe(false);
  expect(r.updateTxns).not.toHaveBeenCalled();
});

test("deleteTxn refuses a row that is not the owner's", async () => {
  r.findTxn.mockResolvedValue(undefined);
  expect((await financeService.deleteTxn(U, "x")).ok).toBe(false);
  expect(r.deleteTxns).not.toHaveBeenCalled();
});

test("Undo refuses a pocket that is not the owner's", async () => {
  r.findPocket.mockResolvedValue(undefined);
  expect((await financeService.restoreTxns(U, [{ ...transferPair[0], kind: "expense", transferId: null }] as never)).ok).toBe(false);
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("Undo drops a category that is not the owner's", async () => {
  r.findPocket.mockResolvedValue(pocket(P1) as never);
  r.findCategory.mockResolvedValue(undefined);
  await financeService.restoreTxns(U, [{ ...transferPair[0], kind: "expense", amount: -5_000, transferId: null, categoryId: CAT }] as never);
  expect(r.insertTxns.mock.calls[0][0][0]).toMatchObject({ userId: U, categoryId: null });
});

test("Undo twice is refused instead of inserting the same ids again", async () => {
  r.findTxn.mockResolvedValue(transferPair[0] as never);
  const res = await financeService.restoreTxns(U, [{ ...transferPair[0], kind: "expense", transferId: null }] as never);
  expect(res).toEqual({ ok: false, error: "Sudah dikembalikan" });
  expect(r.insertTxns).not.toHaveBeenCalled();
});

test("addPocket refuses an account that is not the owner's", async () => {
  r.findAccount.mockResolvedValue(undefined);
  expect((await financeService.addPocket(U, { accountId: ACC, name: "Makan", icon: "coffee", tone: "green" })).ok).toBe(false);
  expect(r.insertPockets).not.toHaveBeenCalled();
});

test("updatePocket refuses a pocket that is not the owner's", async () => {
  r.updatePocket.mockResolvedValue(undefined);
  expect((await financeService.updatePocket(U, { id: P1, name: "Makan", icon: "coffee", tone: "green" })).ok).toBe(false);
  expect(r.updatePocket).toHaveBeenCalledWith(U, P1, expect.anything());
});

test("archivePocket refuses a pocket that is not the owner's", async () => {
  r.findPocket.mockResolvedValue(undefined);
  expect((await financeService.archivePocket(U, P1)).ok).toBe(false);
  expect(r.archivePocket).not.toHaveBeenCalled();
});

test("archiveAccount refuses an account that is not the owner's", async () => {
  r.findAccount.mockResolvedValue(undefined);
  expect((await financeService.archiveAccount(U, ACC)).ok).toBe(false);
  expect(r.archiveAccount).not.toHaveBeenCalled();
});
