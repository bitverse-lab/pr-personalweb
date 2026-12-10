"use client";

import { useEffect, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { dayKey, monthGrid } from "@/features/calendar/format";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * A small month beside the grid for jumping to any date. It browses months on its own, follows
 * the big grid when that moves, and shades the days the grid currently shows.
 */
export default function MonthPicker({
  anchor,
  shown,
  busyDays,
  onPick,
}: {
  /** A day inside the range the grid shows; the picker opens on its month. */
  anchor: Date;
  /** The grid's visible days, [start, end). */
  shown: { start: Date; end: Date } | null;
  busyDays: Set<string>;
  onPick: (date: Date) => void;
}) {
  const [month, setMonth] = useState(() => dayKey(anchor).slice(0, 7));
  const anchorMonth = dayKey(anchor).slice(0, 7);
  useEffect(() => setMonth(anchorMonth), [anchorMonth]);

  const [y, m] = month.split("-").map(Number);
  const step = (by: number) => setMonth(dayKey(new Date(y, m - 1 + by, 1)).slice(0, 7));
  const today = dayKey(new Date());
  const from = shown ? dayKey(shown.start) : "";
  const to = shown ? dayKey(shown.end) : "";
  const label = new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  return (
    <div className="cal-mini" role="group" aria-label="Lompat ke tanggal">
      <div className="cal-mini-head">
        <span className="cal-mini-title" aria-live="polite">{label}</span>
        <button type="button" className="cal-mini-nav" onClick={() => step(-1)} aria-label="Bulan sebelumnya">
          <FiChevronLeft aria-hidden />
        </button>
        <button type="button" className="cal-mini-nav" onClick={() => step(1)} aria-label="Bulan berikutnya">
          <FiChevronRight aria-hidden />
        </button>
      </div>
      <div className="cal-mini-grid">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="cal-mini-wd" aria-hidden>{d}</span>
        ))}
        {monthGrid(`${month}-01`).map((key, i) => {
          if (!key) return <span key={`pad-${i}`} />;
          const inView = key >= from && key < to;
          const date = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8)));
          return (
            <button
              key={key}
              type="button"
              className={`cal-mini-day${inView ? " is-shown" : ""}${key === today ? " is-today" : ""}${busyDays.has(key) ? " is-busy" : ""}`}
              aria-label={date.toLocaleDateString("id-ID", { weekday: "long", month: "long", day: "numeric" })}
              aria-current={key === today ? "date" : undefined}
              onClick={() => onPick(date)}
            >
              {Number(key.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
