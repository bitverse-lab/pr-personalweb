"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DialogShell from "@/components/shared/DialogShell";
import { useToast } from "@/components/shared/ToastProvider";
import { deleteTxn, recordTxn, restoreTxns, transferMoney, updateTxn } from "@/features/money/actions";
import type { MoneyOverview, TxnRowView } from "@/features/money/types";
import AmountInput from "./AmountInput";
import { moneyIcon } from "./icons";

export type TxnMode = "expense" | "income" | "transfer";

const MODE_LABEL: Record<TxnMode, string> = { expense: "Keluar", income: "Masuk", transfer: "Pindah" };

export interface TxnDialogProps {
  overview: MoneyOverview;
  today: string;
  onClose: () => void;
  /** Prefill for a new entry, e.g. Pindah from a given pocket. */
  initial?: { mode?: TxnMode; pocketId?: string; toPocketId?: string; amount?: number };
  /** Edit an existing row instead. Its pockets stay fixed; amount, date, category and note change. */
  edit?: TxnRowView;
}

function PocketSelect({ id, label, overview, value, onChange }: { id: string; label: string; overview: MoneyOverview; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="form-label small mb-1" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="form-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {overview.accounts.map((a) => (
          <optgroup key={a.id} label={a.name}>
            {a.pockets.map((p) => (
              <option key={p.id} value={p.id}>
                {a.name} · {p.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

/** Catat: money out, money in, or a move between pockets. Also edits and deletes an existing row. */
export default function TxnDialog({ overview, today, onClose, initial, edit }: TxnDialogProps) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const firstPocket = overview.accounts[0]?.pockets[0]?.id ?? "";
  const editMode: TxnMode | "adjustment" | null = edit ? (edit.kind === "transfer" ? "transfer" : edit.kind) : null;
  const [mode, setMode] = useState<TxnMode>(initial?.mode ?? "expense");
  const kind = editMode ?? mode;
  const [amount, setAmount] = useState<number | null>(edit ? Math.abs(edit.amount) : (initial?.amount ?? null));
  const [pocketId, setPocketId] = useState(initial?.pocketId ?? firstPocket);
  const [toPocketId, setToPocketId] = useState(
    initial?.toPocketId ?? overview.accounts.flatMap((a) => a.pockets).find((p) => p.id !== (initial?.pocketId ?? firstPocket))?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState<string | null>(edit?.categoryId ?? null);
  const [date, setDate] = useState(edit?.date ?? today);
  const [note, setNote] = useState(edit?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const categories = kind === "income" || kind === "expense" ? overview.categories.filter((c) => c.kind === kind) : [];
  const done = (message: string) => {
    toast.success(message);
    router.refresh();
    onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount === null || amount <= 0) return setError("Isi jumlahnya dulu");
    setError(null);
    startTransition(async () => {
      if (edit) {
        const result = await updateTxn({ id: edit.id, amount, date, categoryId, note });
        return result.ok ? done("Transaksi disimpan") : setError(result.error);
      }
      if (mode === "transfer") {
        const result = await transferMoney({ fromPocketId: pocketId, toPocketId, amount, date, note });
        return result.ok ? done("Uang dipindahkan") : setError(result.error);
      }
      const result = await recordTxn({ kind: mode, pocketId, amount, date, categoryId, note });
      return result.ok ? done(mode === "expense" ? "Pengeluaran dicatat" : "Pemasukan dicatat") : setError(result.error);
    });
  };

  const remove = () =>
    startTransition(async () => {
      if (!edit) return;
      const result = await deleteTxn(edit.id);
      if (!result.ok) return setError(result.error);
      const rows = result.data.restore;
      toast.success("Transaksi dihapus", {
        action: {
          label: "Urungkan",
          onClick: async () => {
            const back = await restoreTxns(rows);
            if (!back.ok) toast.error(back.error);
            router.refresh();
          },
        },
      });
      router.refresh();
      onClose();
    });

  const title = edit
    ? edit.kind === "adjustment"
      ? "Penyesuaian saldo"
      : `Ubah ${edit.kind === "transfer" ? "perpindahan" : edit.kind === "income" ? "pemasukan" : "pengeluaran"}`
    : "Catat transaksi";

  return (
    <DialogShell
      title={title}
      description={edit ? `${edit.accountName} · ${edit.pocketName}` : undefined}
      onClose={onClose}
      // In the sticky footer, so Simpan stays on screen on a phone without scrolling the form.
      footer={
        <>
          {edit && (
            <button type="button" className="btn btn-sm btn-outline-danger me-auto" onClick={remove} disabled={isPending}>
              Hapus
            </button>
          )}
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          <button type="submit" form="txn-form" className="btn btn-primary btn-sm" disabled={isPending || amount === null}>
            Simpan
          </button>
        </>
      }
    >
      <form id="txn-form" onSubmit={submit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {!edit && (
          <div className="btn-group w-100 mb-3" role="group" aria-label="Jenis transaksi">
            {(Object.keys(MODE_LABEL) as TxnMode[]).map((m) => (
              <button key={m} type="button" className={`btn btn-sm ${mode === m ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
        )}

        <div className="mb-2">
          <AmountInput id="txn-amount" label="Jumlah" value={amount} onChange={setAmount} autoFocus />
        </div>

        {!edit &&
          (mode === "transfer" ? (
            <div className="row g-2 mb-3">
              <div className="col-12 col-sm-6">
                <PocketSelect id="txn-from" label="Dari" overview={overview} value={pocketId} onChange={setPocketId} />
              </div>
              <div className="col-12 col-sm-6">
                <PocketSelect id="txn-to" label="Ke" overview={overview} value={toPocketId} onChange={setToPocketId} />
              </div>
            </div>
          ) : (
            <div className="mb-3">
              <PocketSelect id="txn-pocket" label="Kantong" overview={overview} value={pocketId} onChange={setPocketId} />
            </div>
          ))}

        {categories.length > 0 && (
          <fieldset className="mb-3">
            <legend className="form-label small mb-1">Kategori</legend>
            <div className="d-flex flex-wrap gap-2">
              {categories.map((c) => {
                const Icon = moneyIcon(c.icon);
                const on = categoryId === c.id;
                return (
                  <button key={c.id} type="button" className={`money-chip${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => setCategoryId(on ? null : c.id)}>
                    <Icon aria-hidden /> {c.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <div className="row g-2">
          <div className="col-5">
            <label className="form-label small mb-1" htmlFor="txn-date">
              Tanggal
            </label>
            <input id="txn-date" type="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="col-7">
            <label className="form-label small mb-1" htmlFor="txn-note">
              Catatan <span className="text-muted">(opsional)</span>
            </label>
            <input id="txn-note" className="form-control" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

      </form>
    </DialogShell>
  );
}
