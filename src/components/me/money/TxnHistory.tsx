"use client";

import { useState } from "react";
import { FiList, FiRepeat, FiSliders } from "react-icons/fi";
import EmptyState from "@/components/shared/EmptyState";
import { formatRupiah } from "@/features/money/amount";
import type { MoneyOverview, TxnHistory as History, TxnRowView } from "@/features/money/types";
import TxnDialog from "./TxnDialog";
import { moneyIcon } from "./icons";

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function rowTitle(row: TxnRowView): string {
  if (row.kind === "transfer") {
    const other = row.counterpart ? `${row.counterpart.accountName} · ${row.counterpart.pocketName}` : "kantong lain";
    return row.amount < 0 ? `Pindah ke ${other}` : `Pindah dari ${other}`;
  }
  if (row.kind === "adjustment") return "Penyesuaian saldo";
  return row.categoryName ?? (row.kind === "income" ? "Pemasukan" : "Pengeluaran");
}

function RowIcon({ row, categoryIcon }: { row: TxnRowView; categoryIcon?: string }) {
  const Icon = row.kind === "transfer" ? FiRepeat : row.kind === "adjustment" ? FiSliders : moneyIcon(categoryIcon ?? "tag");
  const tone = row.kind === "income" ? "green" : row.kind === "expense" ? "orange" : "slate";
  return (
    <span className={`me-nav-ico me-nav-ico--${tone}`} aria-hidden>
      <Icon />
    </span>
  );
}

export default function TxnHistory({ history, overview, today }: { history: History; overview: MoneyOverview; today: string }) {
  const [editing, setEditing] = useState<TxnRowView | null>(null);
  const iconOf = new Map(overview.categories.map((c) => [c.id, c.icon]));

  if (history.days.length === 0) {
    return <EmptyState icon={FiList} title="Belum ada transaksi" description="Tidak ada transaksi yang cocok di bulan ini." />;
  }

  return (
    <>
      {history.days.map((day) => (
        <section key={day.date} className="card mb-3" aria-labelledby={`day-${day.date}`}>
          <div className="card-header flex-wrap gap-2">
            <h2 id={`day-${day.date}`} className="card-title h6 mb-0">
              {dayLabel(day.date)}
            </h2>
            <span className="small text-muted money-amount">
              {day.income > 0 && <span className="text-success me-2">+{formatRupiah(day.income)}</span>}
              {day.expense > 0 && <span>{formatRupiah(-day.expense)}</span>}
            </span>
          </div>
          <ul className="list-unstyled mb-0 card-body py-1">
            {day.rows.map((row) => (
              <li key={row.id}>
                <button type="button" className="money-txn" onClick={() => setEditing(row)}>
                  <RowIcon row={row} categoryIcon={row.categoryId ? iconOf.get(row.categoryId) : undefined} />
                  <span className="money-txn-text">
                    <span className="money-txn-title">{rowTitle(row)}</span>
                    <span className="money-txn-sub">
                      {row.accountName} · {row.pocketName}
                      {row.note && row.kind !== "adjustment" ? ` — ${row.note}` : ""}
                    </span>
                  </span>
                  <span className={`money-amount ms-auto${row.kind === "income" ? " text-success" : ""}`}>
                    {row.amount > 0 ? "+" : ""}
                    {formatRupiah(row.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {editing && <TxnDialog overview={overview} today={today} edit={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
