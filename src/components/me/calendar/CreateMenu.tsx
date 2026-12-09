"use client";

import { useEffect, useRef, useState } from "react";
import { FiCalendar, FiCheckSquare, FiChevronDown, FiPlus } from "react-icons/fi";

/** The sidebar's Create button: an event (N) or a task, the two things this calendar holds. */
export default function CreateMenu({ onEvent, onTask }: { onEvent: () => void; onTask: () => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey, true);
    wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const pick = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div className="cal-menu-wrap" ref={wrapRef}>
      <button type="button" className="cal-create" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <FiPlus aria-hidden /> Create <FiChevronDown aria-hidden className="cal-create-caret" />
      </button>
      {open && (
        <div className="cal-menu cal-menu--left" role="menu" aria-label="Create">
          <button type="button" role="menuitem" onClick={() => pick(onEvent)}>
            <FiCalendar aria-hidden /> <span>Event</span> <kbd>N</kbd>
          </button>
          <button type="button" role="menuitem" onClick={() => pick(onTask)}>
            <FiCheckSquare aria-hidden /> <span>Task</span>
          </button>
        </div>
      )}
    </div>
  );
}
