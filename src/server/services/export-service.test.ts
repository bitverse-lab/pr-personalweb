import { expect, test, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));

import { DATA_GROUPS, exportService } from "./export-service";

test("the export includes every finance table", () => {
  expect(exportService.tableNames()).toEqual(expect.arrayContaining(["finance_account", "finance_pocket", "finance_category", "finance_txn"]));
});

test("the Data page groups finance under Keuangan", () => {
  expect(DATA_GROUPS.find((g) => g.label === "Keuangan")?.tables).toEqual(["financeAccounts", "financePockets", "financeCategories", "financeTxns"]);
});
