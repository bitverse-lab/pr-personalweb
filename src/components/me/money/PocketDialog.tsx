"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import DialogShell from "@/components/shared/DialogShell";
import { useToast } from "@/components/shared/ToastProvider";
import { addPocket, updatePocket } from "@/features/money/actions";
import { POCKET_TONES } from "@/features/money/schema";
import type { PocketView } from "@/features/money/types";
import { MONEY_ICONS } from "./icons";

const TONE_LABEL: Record<(typeof POCKET_TONES)[number], string> = {
  blue: "Biru",
  info: "Biru muda",
  red: "Merah",
  green: "Hijau",
  yellow: "Kuning",
  orange: "Oranye",
  purple: "Ungu",
  lime: "Lime",
  slate: "Abu",
};

/** New pocket in an account, or edit an existing one's name, icon and colour. */
export default function PocketDialog({
  accountId,
  pocket,
  onClose,
  footerStart,
}: {
  accountId: string;
  pocket?: PocketView;
  onClose: () => void;
  /** Extra actions for an existing pocket (archive, correct the balance), left of Batal/Simpan. */
  footerStart?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(pocket?.name ?? "");
  const [icon, setIcon] = useState(pocket?.icon ?? "wallet");
  const [tone, setTone] = useState<(typeof POCKET_TONES)[number]>(pocket?.tone ?? "green");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = pocket ? await updatePocket({ id: pocket.id, name, icon, tone }) : await addPocket({ accountId, name, icon, tone });
      if (!result.ok) return setError(result.error);
      toast.success(pocket ? "Kantong disimpan" : `Kantong "${name.trim()}" dibuat`);
      router.refresh();
      onClose();
    });
  };

  return (
    <DialogShell title={pocket ? "Ubah kantong" : "Kantong baru"} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="mb-3">
          <label className="form-label small mb-1" htmlFor="pocket-name">
            Nama
          </label>
          <input id="pocket-name" className="form-control" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Makan, Dana darurat" required autoFocus />
        </div>
        <fieldset className="mb-3">
          <legend className="form-label small mb-1">Ikon</legend>
          <div className="money-icon-grid">
            {Object.entries(MONEY_ICONS).map(([key, Icon]) => (
              <button key={key} type="button" className={`money-icon-pick${icon === key ? " is-on" : ""}`} aria-pressed={icon === key} aria-label={key} onClick={() => setIcon(key)}>
                <Icon aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="mb-1">
          <legend className="form-label small mb-1">Warna</legend>
          <div className="d-flex flex-wrap gap-2">
            {POCKET_TONES.map((t) => (
              <button key={t} type="button" className={`money-tone-pick me-nav-ico--${t}${tone === t ? " is-on" : ""}`} aria-pressed={tone === t} aria-label={TONE_LABEL[t]} onClick={() => setTone(t)} />
            ))}
          </div>
        </fieldset>
        <div className="d-flex flex-wrap align-items-center gap-2 mt-4">
          {footerStart}
          <div className="d-flex gap-2 ms-auto">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose} disabled={isPending}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isPending || !name.trim()}>
              Simpan
            </button>
          </div>
        </div>
      </form>
    </DialogShell>
  );
}
