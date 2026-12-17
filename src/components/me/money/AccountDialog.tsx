"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DialogShell from "@/components/shared/DialogShell";
import { useToast } from "@/components/shared/ToastProvider";
import { addAccount } from "@/features/money/actions";

/** A new account (bank, e-wallet, cash). It starts with its own Utama pocket. */
export default function AccountDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await addAccount({ name });
      if (!result.ok) return setError(result.error);
      toast.success(`Rekening "${name.trim()}" dibuat`);
      router.refresh();
      onClose();
    });
  };

  return (
    <DialogShell title="Rekening baru" description="Bank, e-wallet, atau uang tunai. Kantong Utama dibuat otomatis." onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <label className="form-label small mb-1" htmlFor="account-name">
          Nama
        </label>
        <input id="account-name" className="form-control" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Tunai, GoPay" required autoFocus />
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose} disabled={isPending}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={isPending || !name.trim()}>
            Simpan
          </button>
        </div>
      </form>
    </DialogShell>
  );
}
