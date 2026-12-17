import StatCard from "@/components/me/StatCard";
import MoneyActions from "@/components/me/money/MoneyActions";
import TxnFilters from "@/components/me/money/TxnFilters";
import TxnHistory from "@/components/me/money/TxnHistory";
import { getMoneyOverview, getMoneyToday, getTxnHistory } from "@/features/money/actions";
import { formatRupiah } from "@/features/money/amount";
import { txnFilterSchema } from "@/features/money/schema";

type Search = Record<string, string | undefined>;

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  // Empty form fields arrive as "": drop them before validating, and ignore a filter that does not parse.
  const raw = Object.fromEntries(Object.entries(sp).filter(([, v]) => v));
  const parsed = txnFilterSchema.safeParse(raw);
  const filter = parsed.success ? parsed.data : {};
  const [overview, history, today] = await Promise.all([getMoneyOverview(), getTxnHistory(filter), getMoneyToday()]);

  return (
    <>
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
        <TxnFilters filter={filter} month={history.month} overview={overview} />
        <MoneyActions overview={overview} today={today} />
      </div>
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <StatCard label="Masuk" value={formatRupiah(history.income)} tone="green" />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard label="Keluar" value={formatRupiah(history.expense)} tone="orange" />
        </div>
      </div>
      <TxnHistory history={history} overview={overview} today={today} />
    </>
  );
}
