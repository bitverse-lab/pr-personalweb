"use client";

import { useState } from "react";
import { formatRupiah, parseAmount } from "@/features/money/amount";

/** Rupiah field that understands "25rb" and "1,5jt"; shows what it read, and never guesses. */
export default function AmountInput({
  id,
  label,
  value,
  onChange,
  autoFocus,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value === null ? "" : new Intl.NumberFormat("id-ID").format(value));
  const parsed = text.trim() ? parseAmount(text) : null;
  const unreadable = text.trim() !== "" && parsed === null;
  // Echo the reading only when it is not obvious from the text itself.
  const echo = parsed !== null && /[a-z,]/i.test(text.replace(/^\s*rp/i, ""));

  return (
    <div>
      <label className="form-label small mb-1" htmlFor={id}>
        {label}
      </label>
      <div className="input-group">
        <span className="input-group-text">Rp</span>
        <input
          id={id}
          className={`form-control money-amount-input${unreadable ? " is-invalid" : ""}`}
          inputMode="decimal"
          autoComplete="off"
          placeholder="mis. 25rb atau 1.250.000"
          value={text}
          autoFocus={autoFocus}
          aria-invalid={unreadable || undefined}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setText(e.target.value);
            onChange(e.target.value.trim() ? parseAmount(e.target.value) : null);
          }}
          onBlur={() => parsed !== null && setText(new Intl.NumberFormat("id-ID").format(parsed))}
        />
      </div>
      <div id={`${id}-hint`} className={`small mt-1 ${unreadable ? "text-danger" : "text-muted"}`} aria-live="polite">
        {unreadable ? "Jumlah tidak dikenali" : echo ? `= ${formatRupiah(parsed!)}` : "\u00a0"}
      </div>
    </div>
  );
}
