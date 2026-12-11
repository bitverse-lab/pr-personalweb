import Link from "next/link";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import type { TxnFilter } from "@/features/money/schema";
import type { MoneyOverview } from "@/features/money/types";

const KIND_LABEL = { expense: "Keluar", income: "Masuk", transfer: "Pindah", adjustment: "Penyesuaian" } as const;

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

/** Month stepper plus a GET form, so a filtered view is a plain shareable URL. */
export default function TxnFilters({ filter, month, overview }: { filter: TxnFilter; month: string; overview: MoneyOverview }) {
  const href = (over: Partial<TxnFilter>) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filter, month, ...over })) if (v) params.set(k, String(v));
    return `/me/money/transactions?${params}`;
  };
  const active = !!(filter.accountId || filter.pocketId || filter.categoryId || filter.kind || filter.q);

  return (
    <div className="mb-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <Link href={href({ month: shiftMonth(month, -1) })} className="btn btn-sm btn-outline-primary" aria-label="Bulan sebelumnya">
          <FiChevronLeft aria-hidden />
        </Link>
        <h2 className="h6 mb-0 text-capitalize">{monthLabel(month)}</h2>
        <Link href={href({ month: shiftMonth(month, 1) })} className="btn btn-sm btn-outline-primary" aria-label="Bulan berikutnya">
          <FiChevronRight aria-hidden />
        </Link>
      </div>
      <details className="money-filter" open={active}>
        <summary className="small">Filter{active ? " (aktif)" : ""}</summary>
        <form action="/me/money/transactions" className="row g-2 mt-1">
          <input type="hidden" name="month" value={month} />
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1" htmlFor="f-account">Rekening</label>
            <select id="f-account" name="accountId" className="form-select form-select-sm" defaultValue={filter.accountId ?? ""}>
              <option value="">Semua</option>
              {overview.accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1" htmlFor="f-pocket">Kantong</label>
            <select id="f-pocket" name="pocketId" className="form-select form-select-sm" defaultValue={filter.pocketId ?? ""}>
              <option value="">Semua</option>
              {overview.accounts.map((a) => (
                <optgroup key={a.id} label={a.name}>
                  {a.pockets.map((p) => (
                    <option key={p.id} value={p.id}>{a.name} · {p.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-1" htmlFor="f-category">Kategori</label>
            <select id="f-category" name="categoryId" className="form-select form-select-sm" defaultValue={filter.categoryId ?? ""}>
              <option value="">Semua</option>
              {overview.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.kind === "income" ? "masuk" : "keluar"})</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-1" htmlFor="f-kind">Jenis</label>
            <select id="f-kind" name="kind" className="form-select form-select-sm" defaultValue={filter.kind ?? ""}>
              <option value="">Semua</option>
              {Object.entries(KIND_LABEL).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-2">
            <label className="form-label small mb-1" htmlFor="f-q">Cari catatan</label>
            <input id="f-q" name="q" className="form-control form-control-sm" maxLength={100} defaultValue={filter.q ?? ""} />
          </div>
          <div className="col-12 d-flex gap-2">
            <button type="submit" className="btn btn-sm btn-primary">Terapkan</button>
            {active && (
              <Link href={href({ accountId: undefined, pocketId: undefined, categoryId: undefined, kind: undefined, q: undefined })} className="btn btn-sm btn-outline-primary">
                Hapus filter
              </Link>
            )}
          </div>
        </form>
      </details>
    </div>
  );
}
