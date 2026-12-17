"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiEdit2, FiPlus, FiRepeat } from "react-icons/fi";
import StatCard from "@/components/me/StatCard";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/ToastProvider";
import { archiveAccount, archivePocket } from "@/features/money/actions";
import { formatRupiah } from "@/features/money/amount";
import type { AccountView, MoneyOverview, PocketView } from "@/features/money/types";
import AccountDialog from "./AccountDialog";
import AdjustDialog from "./AdjustDialog";
import MoneyActions from "./MoneyActions";
import TxnDialog, { type TxnDialogProps } from "./TxnDialog";
import PocketDialog from "./PocketDialog";
import { moneyIcon } from "./icons";

type Open =
  | { kind: "account" }
  | { kind: "pocket"; accountId: string; pocket?: PocketView }
  | { kind: "archive-pocket"; pocket: PocketView }
  | { kind: "archive-account"; account: AccountView }
  | { kind: "move"; initial: TxnDialogProps["initial"] }
  | { kind: "adjust"; pocket: PocketView; accountName: string }
  | null;

export function Balance({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`money-amount${value < 0 ? " text-danger" : ""} ${className}`}>{formatRupiah(value)}</span>;
}

function PocketRow({ pocket, onEdit, onMove }: { pocket: PocketView; onEdit: () => void; onMove: () => void }) {
  const Icon = moneyIcon(pocket.icon);
  return (
    <li className="money-pocket">
      <span className={`me-nav-ico me-nav-ico--${pocket.tone}`} aria-hidden>
        <Icon />
      </span>
      <span className="money-pocket-name">
        {pocket.name}
        {pocket.isMain && pocket.name !== "Utama" && <span className="badge bg-soft-secondary ms-2">Utama</span>}
      </span>
      <Balance value={pocket.balance} className="ms-auto" />
      <button type="button" className="btn btn-sm btn-outline-primary border-0" aria-label={`Pindahkan dari ${pocket.name}`} onClick={onMove}>
        <FiRepeat aria-hidden />
      </button>
      <button type="button" className="btn btn-sm btn-outline-primary border-0" aria-label={`Ubah ${pocket.name}`} onClick={onEdit}>
        <FiEdit2 aria-hidden />
      </button>
    </li>
  );
}

export default function PocketBoard({ overview, today }: { overview: MoneyOverview; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState<Open>(null);

  const runArchive = (run: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string, pocket?: PocketView) =>
    startTransition(async () => {
      const result = await run();
      setOpen(null);
      if (!result.ok) {
        // A pocket with money left: offer to move the rest to its account's Utama, then archive again.
        const main = pocket && overview.accounts.find((a) => a.id === pocket.accountId)?.pockets.find((p) => p.isMain);
        // The balance on screen can lag a just-saved move, so the offer does not depend on it; it only prefills.
        const offer =
          main && pocket
            ? {
                label: "Pindahkan ke Utama",
                onClick: () =>
                  setOpen({ kind: "move", initial: { mode: "transfer", pocketId: pocket.id, toPocketId: main.id, amount: pocket.balance > 0 ? pocket.balance : undefined } }),
              }
            : undefined;
        return toast.error(result.error, offer ? { action: offer } : undefined);
      }
      toast.success(done);
      router.refresh();
    });

  const byAccount = overview.accounts.map((a) => `${a.name} ${formatRupiah(a.total)}`).join(" · ");

  return (
    <>
      <div className="row g-3 mb-4 align-items-stretch">
        <div className="col-12 col-md-6 col-xl-4">
          <StatCard label="Total uang" value={formatRupiah(overview.total)} hint={byAccount} tone="green" />
        </div>
        <div className="col-12 col-md-6 col-xl-8 d-flex flex-wrap align-items-end justify-content-md-end gap-2">
          <MoneyActions overview={overview} today={today} />
          <button type="button" className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1" onClick={() => setOpen({ kind: "account" })}>
            <FiPlus aria-hidden /> Rekening baru
          </button>
        </div>
      </div>

      <div className="row g-3">
        {overview.accounts.map((account) => (
          <div key={account.id} className="col-12 col-xl-6">
            <section className="card h-100" aria-labelledby={`acc-${account.id}`}>
              <div className="card-header flex-wrap gap-2">
                <h2 id={`acc-${account.id}`} className="card-title h6 mb-0">
                  {account.name}
                </h2>
                <Balance value={account.total} className="fw-semibold" />
              </div>
              <div className="card-body pt-2">
                <ul className="list-unstyled mb-3">
                  {account.pockets.map((pocket) => (
                    <PocketRow
                      key={pocket.id}
                      pocket={pocket}
                      onEdit={() => setOpen({ kind: "pocket", accountId: account.id, pocket })}
                      onMove={() => setOpen({ kind: "move", initial: { mode: "transfer", pocketId: pocket.id } })}
                    />
                  ))}
                </ul>
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-soft-primary d-inline-flex align-items-center gap-1" onClick={() => setOpen({ kind: "pocket", accountId: account.id })}>
                    <FiPlus aria-hidden /> Kantong baru
                  </button>
                  <button type="button" className="btn btn-sm btn-link text-muted ms-auto" onClick={() => setOpen({ kind: "archive-account", account })}>
                    Arsipkan rekening
                  </button>
                </div>
              </div>
            </section>
          </div>
        ))}
      </div>

      {open?.kind === "account" && <AccountDialog onClose={() => setOpen(null)} />}
      {open?.kind === "pocket" && (
        <PocketDialog
          accountId={open.accountId}
          pocket={open.pocket}
          onClose={() => setOpen(null)}
          footerStart={
            open.pocket ? (
              <>
                {!open.pocket.isMain && (
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setOpen({ kind: "archive-pocket", pocket: open.pocket! })}>
                    Arsipkan
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => setOpen({ kind: "adjust", pocket: open.pocket!, accountName: overview.accounts.find((a) => a.id === open.accountId)?.name ?? "" })}
                >
                  Sesuaikan saldo
                </button>
              </>
            ) : null
          }
        />
      )}
      {open?.kind === "archive-pocket" && (
        <ConfirmDialog
          title="Arsipkan kantong?"
          message={`"${open.pocket.name}" disembunyikan. Riwayat transaksinya tetap ada.`}
          confirmLabel="Arsipkan"
          isPending={isPending}
          onConfirm={() => runArchive(() => archivePocket(open.pocket.id), "Kantong diarsipkan", open.pocket)}
          onCancel={() => setOpen(null)}
        />
      )}
      {open?.kind === "archive-account" && (
        <ConfirmDialog
          title="Arsipkan rekening?"
          message={`"${open.account.name}" dan kantongnya disembunyikan. Riwayat transaksinya tetap ada.`}
          confirmLabel="Arsipkan"
          isPending={isPending}
          onConfirm={() => runArchive(() => archiveAccount(open.account.id), "Rekening diarsipkan")}
          onCancel={() => setOpen(null)}
        />
      )}
      {open?.kind === "move" && <TxnDialog overview={overview} today={today} initial={open.initial} onClose={() => setOpen(null)} />}
      {open?.kind === "adjust" && <AdjustDialog pocket={open.pocket} accountName={open.accountName} today={today} onClose={() => setOpen(null)} />}
    </>
  );
}
