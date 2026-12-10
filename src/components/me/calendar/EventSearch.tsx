"use client";

import { useEffect, useRef, useState } from "react";
import { FiSearch, FiX } from "react-icons/fi";
import { searchEvents } from "@/features/calendar/actions";
import { formatWhen } from "@/features/calendar/format";
import { eventColorHex } from "@/features/calendar/colors";
import type { CalendarEventInput, ScreenPoint } from "./CalendarView";

interface Props {
  onPick: (event: CalendarEventInput, at: ScreenPoint) => void;
  onClose: () => void;
}

/** Header search: matches title, place and notes across every date, like Google Calendar's. */
export function EventSearch({ onPick, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<CalendarEventInput[] | null>(null);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const thisYear = new Date().getFullYear();

  // Debounced; a newer query makes an older answer stale, so only the latest one is shown.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setHits(null);
      return;
    }
    let live = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const rows = await searchEvents(q);
      if (!live) return;
      setHits(rows);
      setLoading(false);
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [onClose]);

  return (
    <div className="cal-search" ref={rootRef} role="search">
      <FiSearch className="cal-search-icon" aria-hidden />
      <input
        type="text"
        className="form-control form-control-sm"
        placeholder="Cari acara"
        aria-label="Cari acara"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") {
            e.preventDefault();
            rootRef.current?.querySelector<HTMLButtonElement>(".cal-search-hit")?.focus();
          }
        }}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- opened on purpose by the user
        autoFocus
        maxLength={100}
      />
      <button type="button" className="cal-icon-btn" onClick={onClose} aria-label="Tutup pencarian">
        <FiX aria-hidden />
      </button>

      {hits && (
        <div className="cal-search-results" aria-live="polite">
          {hits.length === 0 ? (
            <p className="cal-search-empty">{loading ? "Searching…" : "Tidak ada acara yang cocok."}</p>
          ) : (
            <ul>
              {hits.map((ev) => (
                <li key={ev.id}>
                  <button
                    type="button"
                    className="cal-search-hit"
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      onPick(ev, { x: r.left + r.width / 2, y: r.bottom });
                    }}
                    onKeyDown={(e) => {
                      const li = e.currentTarget.parentElement;
                      const next = e.key === "ArrowDown" ? li?.nextElementSibling : e.key === "ArrowUp" ? li?.previousElementSibling : null;
                      if (!next) return;
                      e.preventDefault();
                      next.querySelector<HTMLButtonElement>("button")?.focus();
                    }}
                  >
                    <span className="cal-search-dot" style={{ background: eventColorHex(ev.color) }} aria-hidden />
                    <span className="cal-search-title">{ev.title}</span>
                    <span className="cal-search-when">
                      {formatWhen(new Date(ev.start), new Date(ev.end), ev.allDay)}
                      {new Date(ev.start).getFullYear() !== thisYear && `, ${new Date(ev.start).getFullYear()}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
