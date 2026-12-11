"use client";

import { useState } from "react";
import { FiPlus } from "react-icons/fi";
import type { MoneyOverview } from "@/features/money/types";
import TxnDialog from "./TxnDialog";

/** "Catat transaksi": a button on desktop, a floating button on phones (thumb reach, like Calendar). */
export default function MoneyActions({ overview, today }: { overview: MoneyOverview; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm d-none d-lg-inline-flex align-items-center gap-1" onClick={() => setOpen(true)}>
        <FiPlus aria-hidden /> Catat transaksi
      </button>
      <button type="button" className="cal-fab d-lg-none" aria-label="Catat transaksi" onClick={() => setOpen(true)}>
        <FiPlus aria-hidden />
      </button>
      {open && <TxnDialog overview={overview} today={today} onClose={() => setOpen(false)} />}
    </>
  );
}
