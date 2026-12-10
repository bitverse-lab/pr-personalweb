"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FiCheck, FiChevronDown } from "react-icons/fi";
import type { CalendarViewMode } from "./CalendarView";

export interface ViewOption {
  value: CalendarViewMode;
  label: string;
  key: string;
}

/**
 * The view switcher as one menu, with each view's key written beside it so the shortcuts teach
 * themselves, and the display toggles underneath.
 */
export default function ViewMenu({
  view,
  options,
  toggles,
  onPick,
}: {
  view: CalendarViewMode;
  options: ViewOption[];
  toggles: { label: string; on: boolean; onToggle: () => void }[];
  onPick: (view: CalendarViewMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = options.find((o) => o.value === view)?.label ?? "Tampilan";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      wrapRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey, true);
    wrapRef.current?.querySelector<HTMLElement>('[role="menu"] [aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // Arrow keys walk the items, as in any menu.
  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]'));
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  return (
    <div className="cal-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="btn btn-sm btn-outline-primary cal-view-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {current} <FiChevronDown aria-hidden />
      </button>
      {open && (
        <div className="cal-menu" role="menu" id={menuId} aria-label="Tampilan" tabIndex={-1} onKeyDown={onMenuKey}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitemradio"
              aria-checked={o.value === view}
              onClick={() => {
                setOpen(false);
                onPick(o.value);
              }}
            >
              <span>{o.label}</span>
              <kbd>{o.key.toUpperCase()}</kbd>
            </button>
          ))}
          <hr />
          {toggles.map((t) => (
            <button key={t.label} type="button" role="menuitemcheckbox" aria-checked={t.on} onClick={t.onToggle}>
              <span className="cal-menu-check">{t.on && <FiCheck aria-hidden />}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
