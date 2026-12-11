"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DialogShell from "@/components/shared/DialogShell";
import { useToast } from "@/components/shared/ToastProvider";
import { adjustBalance } from "@/features/money/actions";
import { formatRupiah } from "@/features/money/amount";
import type { PocketView } from "@/features/money/types";
import AmountInput from "./AmountInput";

/** When the record and the bank app disagree: type the real balance, the gap is booked as a correction. */
export default function AdjustDialog({ pocket, accountName, today, onClose }: { pocket: PocketView; accountName: string; today: string; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [actual, setActual] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (actual === null) return setError("Isi saldo sebenarnya dulu");
    startTransition(async () => {
      const result = await adjustBalance({ pocketId: pocket.id, actualBalance: actual, date: today });
      if (!result.ok) return setError(result.error);
      toast.success(result.data ? `Selisih ${formatRupiah(result.data.amount)} dicatat` : "Saldo sudah cocok");
      router.refresh();
      onClose();
    });
  };

  return (
    <DialogShell title="Sesuaikan saldo" description={`${accountName} · ${pocket.name} — tercatat ${formatRupiah(pocket.balance)}`} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <AmountInput id="adjust-actual" label="Saldo sebenarnya" value={actual} onChange={setActual} autoFocus />
        <p className="text-muted small mb-0">Selisihnya dicatat sebagai penyesuaian, bukan pemasukan atau pengeluaran.</p>
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={isPending || actual === null}>
            Simpan
          </button>
        </div>
      </form>
    </DialogShell>
  );
}
