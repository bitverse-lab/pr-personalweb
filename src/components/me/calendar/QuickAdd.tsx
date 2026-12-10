"use client";

import { useId, useState, useTransition } from "react";
import { createEvent } from "@/features/calendar/actions";
import { createTask } from "@/features/tasks/actions";
import { dayKey, formatLength, formatMinutes, formatWhen, minutesOfDay, retime, type DateSelection } from "@/features/calendar/format";
import type { EventColor } from "@/db/schema/productivity";
import CalendarPopover from "./CalendarPopover";
import CategoryPicker from "./CategoryPicker";
import ConflictNote from "./ConflictNote";
import type { ScreenPoint } from "./CalendarView";
import type { EventFormValues } from "./EventFormDialog";

/**
 * Click a day (or drag across hours), type a title, press Enter. The full form is one click
 * away under "More options", carrying over whatever was typed. The Task tab turns the same pick
 * into a task due that day instead.
 */
export default function QuickAdd({
  selection,
  at,
  onClose,
  onCreated,
  onMoreOptions,
  onSelectionChange,
  onTaskCreated,
}: {
  selection: DateSelection;
  at: ScreenPoint;
  onClose: () => void;
  onCreated: (title: string, id?: string) => void;
  onMoreOptions: (values: EventFormValues) => void;
  /** The times were changed in the card; the grid redraws the picked block to match. */
  onSelectionChange: (selection: DateSelection) => void;
  onTaskCreated: (title: string) => void;
}) {
  const [kind, setKind] = useState<"event" | "task">("event");
  const [title, setTitle] = useState("");
  const [color, setColor] = useState<EventColor>("blue");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const catLabel = useId();
  const allDayId = useId();
  const start = new Date(selection.start);
  const end = new Date(selection.end);
  const startMin = minutesOfDay(start);
  // A span that runs past midnight is edited from the card only as all-day or via More options.
  const sameDay = !selection.allDay && end.getTime() - start.getTime() <= (24 * 60 - startMin) * 60_000;
  const endMin = startMin + Math.round((end.getTime() - start.getTime()) / 60_000);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    startTransition(async () => {
      if (kind === "task") {
        const made = await createTask({ title, dueDate: dayKey(start) });
        if (!made.ok) setError(made.error);
        else onTaskCreated(title.trim());
        return;
      }
      const result = await createEvent({ title, start: selection.start, end: selection.end, allDay: selection.allDay, color });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onCreated(title.trim(), (result.data as { id?: string } | null)?.id);
    });
  };

  return (
    <CalendarPopover at={at} label="Tambah acara" onClose={onClose}>
      <form onSubmit={submit}>
        <label className="visually-hidden" htmlFor="quick-add-title">Judul acara</label>
        <input
          id="quick-add-title"
          className="form-control mb-2"
          placeholder="Tambahkan judul"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          autoComplete="off"
          data-autofocus
        />
        <div className="cal-pop-kinds" role="radiogroup" aria-label="Tambah sebagai">
          {(["event", "task"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={`cal-pop-kind${kind === k ? " is-on" : ""}`} onClick={() => setKind(k)}>
              {k === "event" ? "Acara" : "Tugas"}
            </button>
          ))}
        </div>
        {kind === "task" ? (
          <p className="cal-pop-when">Tenggat {start.toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric" })}</p>
        ) : sameDay ? (
          <div className="cal-pop-times">
            <span className="cal-pop-day">{start.toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric" })}</span>
            <label className="visually-hidden" htmlFor="quick-add-start">Mulai</label>
            <select id="quick-add-start" className="form-select form-select-sm" value={startMin} onChange={(e) => onSelectionChange(retime(selection, { start: Number(e.target.value) }))}>
              {/* Every quarter hour, the same steps as dragging on the grid. */}
              {Array.from({ length: 96 }, (_, i) => i * 15).map((m) => (
                <option key={m} value={m}>{formatMinutes(m)}</option>
              ))}
            </select>
            <span aria-hidden>–</span>
            <label className="visually-hidden" htmlFor="quick-add-end">Berakhir</label>
            <select id="quick-add-end" className="form-select form-select-sm" value={endMin} onChange={(e) => onSelectionChange(retime(selection, { end: Number(e.target.value) }))}>
              {Array.from({ length: 96 }, (_, i) => (i + 1) * 15)
                .filter((m) => m > startMin)
                .concat(endMin % 15 === 0 ? [] : [endMin])
                .sort((a, b) => a - b)
                .map((m) => (
                  <option key={m} value={m}>{`${formatMinutes(m % 1440)} (${formatLength(m - startMin)})`}</option>
                ))}
            </select>
          </div>
        ) : (
          <p className="cal-pop-when">{formatWhen(start, end, selection.allDay)}</p>
        )}
        {kind === "event" && (
          <>
            <div className="form-check mb-2">
              <input
                id={allDayId}
                type="checkbox"
                className="form-check-input"
                checked={selection.allDay}
                onChange={(e) => onSelectionChange(retime(selection, { allDay: e.target.checked }))}
              />
              <label className="form-check-label small" htmlFor={allDayId}>Seharian</label>
            </div>
            <span id={catLabel} className="visually-hidden">Kategori</span>
            <CategoryPicker value={color} onChange={setColor} labelledBy={catLabel} />
            <ConflictNote start={selection.start} end={selection.end} allDay={selection.allDay} />
          </>
        )}
        {error && <p className="small text-danger mb-2" role="alert">{error}</p>}
        <div className="d-flex justify-content-between align-items-center gap-2 mt-3">
          <button
            type="button"
            className={`btn btn-sm btn-outline-primary border-0 px-2${kind === "task" ? " invisible" : ""}`}
            onClick={() => onMoreOptions({ title, start: selection.start, end: selection.end, allDay: selection.allDay, color })}
          >
            Opsi lainnya
          </button>
          <button type="submit" className="btn btn-sm btn-primary" disabled={isPending || !title.trim()}>
            {isPending ? "Saving…" : "Simpan"}
          </button>
        </div>
      </form>
    </CalendarPopover>
  );
}
