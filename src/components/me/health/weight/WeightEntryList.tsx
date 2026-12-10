"use client";

import { useState, useTransition } from "react";
import { FiTrash2 } from "react-icons/fi";
import { deleteWeight, logWeight } from "@/features/health/weight-actions";
import { fmtDate } from "@/features/health/format";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/ToastProvider";
import type { WeightEntryDto } from "@/server/services/weight-service";

export default function WeightEntryList({ entries }: { entries: WeightEntryDto[] }) {
  const [target, setTarget] = useState<WeightEntryDto | null>(null);
  // A daily log grows to hundreds of rows; show the last two weeks and let the rest unfold.
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? entries : entries.slice(0, 14);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const confirmDelete = () => {
    if (!target) return;
    const entry = target;
    startTransition(async () => {
      const result = await deleteWeight(entry.id);
      setTarget(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Catatan dihapus", {
        action: {
          label: "Urungkan",
          onClick: () => {
            void logWeight({ date: entry.date, weightKg: entry.weightKg, bodyFatPct: entry.bodyFatPct ?? "", note: entry.note ?? "" }).then(
              (r) => (r.ok ? toast.success("Catatan dipulihkan") : toast.error(r.error))
            );
          },
        },
      });
    });
  };

  return (
    <>
      <div className="table-responsive">
        <table className="table table-sm align-middle mb-0">
          <thead>
            <tr className="text-muted small">
              <th>Tanggal</th>
              <th className="text-end">Berat badan</th>
              <th className="text-end">Lemak tubuh</th>
              <th>Catatan</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => (
              <tr key={e.id}>
                <td>{fmtDate(e.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</td>
                <td className="text-end fw-semibold">{e.weightKg} kg</td>
                <td className="text-end text-muted">{e.bodyFatPct ? `${e.bodyFatPct}%` : "—"}</td>
                <td className="text-muted small">{e.note}</td>
                <td className="text-end">
                  <button type="button" className="btn btn-sm btn-outline-danger border-0" onClick={() => setTarget(e)} aria-label={`Hapus catatan ${e.date}`}>
                    <FiTrash2 />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {entries.length > 14 && (
        <button type="button" className="btn btn-sm btn-outline-primary border-0 mt-2" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Tampilkan lebih sedikit" : `Tampilkan semua ${entries.length} catatan`}
        </button>
      )}
      {target && (
        <ConfirmDialog
          title="Hapus catatan?"
          message={`${target.weightKg} kg pada ${fmtDate(target.date)} akan dihapus. Kamu bisa mengurungkannya sesaat setelahnya.`}
          isPending={isPending}
          onConfirm={confirmDelete}
          onCancel={() => setTarget(null)}
        />
      )}
    </>
  );
}
