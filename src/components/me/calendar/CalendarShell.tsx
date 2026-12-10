"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { FiCheckSquare, FiChevronLeft, FiChevronRight, FiHelpCircle, FiMenu, FiPlus, FiSearch, FiX } from "react-icons/fi";
import EventFormDialog, { type EventFormValues } from "./EventFormDialog";
import QuickAdd from "./QuickAdd";
import { EventPeek, TaskPeek } from "./EventPeek";
import TasksPanel from "./TasksPanel";
import { EventSearch } from "./EventSearch";
import ViewMenu, { type ViewOption } from "./ViewMenu";
import CreateMenu from "./CreateMenu";
import WeekStrip from "./WeekStrip";
import MonthPicker from "./MonthPicker";
import ShortcutsDialog from "./ShortcutsDialog";
import { getCalendarRange, getHolidays, createEvent, moveEvent, deleteEvent, skipOccurrence } from "@/features/calendar/actions";
import { expandSeries } from "@/features/calendar/recurrence";
import type { Holiday } from "@/features/calendar/holidays";
import { completeTask, reopenTask } from "@/features/tasks/actions";
import { toCalendarEventInput } from "@/features/calendar/mappers";
import { EVENT_CATEGORY, EVENT_COLOR_KEYS, EVENT_COLORS } from "@/features/calendar/colors";
import { dayKey, type CalendarTask, type DateSelection } from "@/features/calendar/format";
import { useToast } from "@/components/shared/ToastProvider";
import type { EventColor } from "@/db/schema/productivity";
import type { CalendarApi, CalendarEventInput, CalendarViewMode, EventMove, ScreenPoint } from "./CalendarView";

// A grid-shaped placeholder while FullCalendar loads, so the page does not jump from a spinner to a month.
function GridSkeleton() {
  return (
    <div className="cal-skeleton" role="status" aria-label="Memuat kalender">
      <div className="cal-skeleton-head">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="skeleton" />
        ))}
      </div>
      {Array.from({ length: 5 }, (_, r) => (
        <div key={r} className="cal-skeleton-row">
          {Array.from({ length: 7 }, (_, c) => (
            <div key={c}>
              <span className="skeleton cal-skeleton-num" />
              {(r * 7 + c) % 3 === 0 && <span className="skeleton cal-skeleton-ev" />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const CalendarView = dynamic(() => import("./CalendarView"), { ssr: false, loading: GridSkeleton });

// One-shot animation classes on the grid wrapper (see replay()).
const ANIMS = ["nav-next", "nav-prev", "nav-view", "nav-today", "nav-filter"] as const;
type Anim = (typeof ANIMS)[number];
const savedId = (data: unknown) => (data as { id?: string } | null)?.id;

// Google Calendar's order and keys, so the habit carries over.
const VIEW_OPTIONS: ViewOption[] = [
  { value: "timeGridDay", label: "Hari", key: "d" },
  { value: "timeGridWeek", label: "Minggu", key: "w" },
  { value: "dayGridMonth", label: "Bulan", key: "m" },
  { value: "multiMonthYear", label: "Tahun", key: "y" },
  { value: "listSchedule", label: "Jadwal", key: "a" },
  { value: "timeGridFourDay", label: "4 hari", key: "x" },
];

// Per-viewer conveniences only; the page works the same with storage blocked.
const STORE = { view: "cal:view", hidden: "cal:hidden", tasks: "cal:tasks", hint: "cal:hint-dismissed", weekends: "cal:weekends", side: "cal:side", tasksPanel: "cal:tasks-panel", doneTasks: "cal:done-tasks", holidays: "cal:holidays" };
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the choice simply isn't remembered */
  }
};

type Peek = { kind: "event"; id: string; at: ScreenPoint } | { kind: "task"; id: string; at: ScreenPoint };
type Dialog = { values: EventFormValues; heading?: string };

interface CalendarShellProps {
  initialEvents: CalendarEventInput[];
  initialRange: { start: string; end: string };
  /** The owner's calendar day ("YYYY-MM-DD"), for task due labels. */
  today: string;
}

export default function CalendarShell({ initialEvents, initialRange, today }: CalendarShellProps) {
  const [calendarApi, setCalendarApi] = useState<CalendarApi | null>(null);
  const [rangeTitle, setRangeTitle] = useState("");
  const [viewStart, setViewStart] = useState<Date>(() => new Date());
  // Stored events: a repeating one is a single row here, drawn as occurrences via `drawn` below.
  const [events, setEvents] = useState<CalendarEventInput[]>(initialEvents);
  const [visibleRange, setVisibleRange] = useState(initialRange);
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [view, setView] = useState<CalendarViewMode>("dayGridMonth");
  const [isPhone, setIsPhone] = useState(false);
  const [hidden, setHidden] = useState<Set<EventColor>>(new Set());
  const [showTasks, setShowTasks] = useState(true);
  const [weekends, setWeekends] = useState(true);
  const [sideOpen, setSideOpen] = useState(true);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [tasksVersion, setTasksVersion] = useState(0);
  const [showDoneTasks, setShowDoneTasks] = useState(false);
  // Indonesian public holidays, on by default as in Google Calendar; fetched once, when first shown.
  const [showHolidays, setShowHolidays] = useState(true);
  const [holidays, setHolidays] = useState<Holiday[] | null>(null);
  const [shown, setShown] = useState<{ start: Date; end: Date } | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [quickAdd, setQuickAdd] = useState<{ selection: DateSelection; at: ScreenPoint } | null>(null);
  const [peek, setPeek] = useState<Peek | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  // The event picked from search, shown in the peek until the new range's data arrives.
  const [searchHit, setSearchHit] = useState<CalendarEventInput | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [showKeys, setShowKeys] = useState(false);
  // Separate pending flags: only a range load dims the grid; a mutation in the background never does.
  const [isPending, startTransition] = useTransition();
  const [isRangePending, startRange] = useTransition();
  const [landedId, setLandedId] = useState<string | null>(null);
  const animRef = useRef<HTMLDivElement>(null);
  const currentRange = useRef(initialRange);
  const toast = useToast();

  const handleCalendarApi = useCallback((api: CalendarApi | null) => setCalendarApi(api), []);

  // Restore the viewer's choices once mounted (storage is not available during server render).
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767.98px)").matches;
    setIsPhone(phone);
    const stored = read(STORE.view) as CalendarViewMode | null;
    const initial = phone ? "listDay" : stored && VIEW_OPTIONS.some((o) => o.value === stored) ? stored : "dayGridMonth";
    setView(initial);
    calendarApi?.changeView(initial);
    const hiddenRaw = read(STORE.hidden);
    if (hiddenRaw) setHidden(new Set(hiddenRaw.split(",").filter((c): c is EventColor => (EVENT_COLOR_KEYS as readonly string[]).includes(c))));
    setShowTasks(read(STORE.tasks) !== "0");
    setWeekends(read(STORE.weekends) !== "0");
    // Narrow screens start with the sidebar folded away, as a drawer behind the menu button.
    setSideOpen(!window.matchMedia("(max-width: 1199.98px)").matches && read(STORE.side) !== "0");
    setTasksOpen(read(STORE.tasksPanel) === "1" && !window.matchMedia("(max-width: 1199.98px)").matches);
    setShowDoneTasks(read(STORE.doneTasks) === "1");
    setShowHolidays(read(STORE.holidays) !== "0");
    setHintOpen(read(STORE.hint) !== "1");
  }, [calendarApi]);

  // Countdowns in the event card stay honest without a reload.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // FullCalendar fires datesSet again on every resize and height change; only a new range needs data.
  const loadedRange = useRef("");
  const refetch = (range: { start: string; end: string }, force = false) => {
    currentRange.current = range;
    setVisibleRange((prev) => (prev.start === range.start && prev.end === range.end ? prev : range));
    const key = `${range.start}|${range.end}`;
    if (!force && key === loadedRange.current) return;
    loadedRange.current = key;
    startRange(async () => {
      const { events: rows, tasks: dated } = await getCalendarRange(range);
      setEvents(rows.map(toCalendarEventInput));
      setTasks(dated);
    });
  };

  const refreshAll = () => {
    refetch(currentRange.current, true);
    window.dispatchEvent(new Event("cal:reminders-changed"));
    setTasksVersion((v) => v + 1);
  };

  // Restart a one-shot animation: drop any running one, force a reflow, add the new class. The
  // wrapper className is static in JSX, so React never strips the class mid-animation.
  const replay = (anim: Anim) => {
    const el = animRef.current;
    if (!el) return;
    el.classList.remove(...ANIMS);
    void el.offsetWidth;
    el.classList.add(anim);
  };

  const goPrev = () => {
    calendarApi?.prev();
    replay("nav-prev");
  };
  const goNext = () => {
    calendarApi?.next();
    replay("nav-next");
  };
  const goToday = () => {
    // Slide only when today is outside the visible range; otherwise there is nowhere to travel.
    const shown = calendarApi?.view;
    const now = new Date();
    const travelled = Boolean(shown && (now < shown.activeStart || now >= shown.activeEnd));
    const forward = Boolean(shown && now >= shown.activeEnd);
    calendarApi?.today();
    if (travelled) replay(forward ? "nav-next" : "nav-prev");
    // Pulse the date once it is on screen, after any slide has settled.
    window.setTimeout(() => replay("nav-today"), travelled ? 300 : 0);
  };

  const changeView = (nextView: CalendarViewMode) => {
    setView(nextView);
    calendarApi?.changeView(nextView);
    if (!isPhone) write(STORE.view, nextView);
    replay("nav-view");
  };

  // Mark what just landed (created, moved, restored) so the eye finds it; the class expires.
  const land = (id: string | undefined) => {
    if (!id) return;
    setLandedId(id);
    window.setTimeout(() => setLandedId((cur) => (cur === id ? null : cur)), 4000);
  };

  const newEventValues = (): EventFormValues => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    return { title: "", start: start.toISOString(), end: new Date(start.getTime() + 3600_000).toISOString(), allDay: false };
  };

  // ---- Mutations with Undo ----
  const restore = (values: EventFormValues) => {
    startTransition(async () => {
      const result = await createEvent({
        title: values.title,
        description: values.description ?? undefined,
        location: values.location ?? undefined,
        start: values.start,
        end: values.end,
        allDay: values.allDay,
        color: values.color,
        recurrence: values.recurrence ?? null,
        reminderMinutes: values.reminderMinutes ?? null,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Acara dipulihkan");
      land(savedId(result.data));
      refreshAll();
    });
  };

  const handleDeleted = (values: EventFormValues) => {
    toast.success("Acara dihapus", { action: { label: "Urungkan", onClick: () => restore(values) } });
  };

  // "one" removes a single occurrence of a repeating event; anything else deletes the stored event.
  const deleteFromPeek = (event: CalendarEventInput, scope: "one" | "all") => {
    setPeek(null);
    startTransition(async () => {
      if (scope === "one" && event.seriesId && event.occurrence) {
        const skip = (on: boolean) => skipOccurrence({ id: event.seriesId, occurrence: event.occurrence, skip: on });
        const result = await skip(true);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success("Acara dihapus", {
          action: {
            label: "Urungkan",
            onClick: () =>
              startTransition(async () => {
                const back = await skip(false);
                if (!back.ok) toast.error(back.error);
                refreshAll();
              }),
          },
        });
        refreshAll();
        return;
      }
      const row = stored(event);
      const result = await deleteEvent(row.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      handleDeleted({ ...row });
      refreshAll();
    });
  };

  const handleMove = (move: EventMove, revert: () => void) => {
    startTransition(async () => {
      const { previous, ...next } = move;
      const result = await moveEvent(next);
      if (!result.ok) {
        revert();
        toast.error(result.error);
        return;
      }
      land(move.id);
      refreshAll();
      toast.success("Acara dipindah", {
        action: {
          label: "Urungkan",
          onClick: () =>
            startTransition(async () => {
              const back = await moveEvent({ id: move.id, ...previous });
              if (!back.ok) toast.error(back.error);
              else land(move.id);
              refreshAll();
            }),
        },
      });
    });
  };

  const toggleTask = (task: CalendarTask) => {
    startTransition(async () => {
      const result = task.done ? await reopenTask(task.id) : await completeTask(task.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setPeek(null);
      toast.success(task.done ? "Tugas dibuka lagi" : "Tugas selesai");
      refreshAll();
    });
  };

  // ---- Filters ----
  const toggleCategory = (c: EventColor) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      write(STORE.hidden, Array.from(next).join(","));
      return next;
    });
    replay("nav-filter");
  };
  const toggleTasks = () => {
    setShowTasks((v) => {
      write(STORE.tasks, v ? "0" : "1");
      return !v;
    });
    replay("nav-filter");
  };
  const toggleWeekends = () => {
    setWeekends((v) => {
      write(STORE.weekends, v ? "0" : "1");
      return !v;
    });
    replay("nav-filter");
  };
  const narrow = () => window.matchMedia("(max-width: 1199.98px)").matches;
  // On wide screens the choice is remembered; on narrow ones the panels are drawers that just close.
  const toggleSide = () => {
    setSideOpen((v) => {
      if (!narrow()) write(STORE.side, v ? "0" : "1");
      return !v;
    });
  };
  const toggleTasksPanel = (force?: boolean) => {
    setTasksOpen((v) => {
      const next = force ?? !v;
      if (!narrow()) write(STORE.tasksPanel, next ? "1" : "0");
      return next;
    });
  };
  useEffect(() => {
    if (!showHolidays || holidays) return;
    let live = true;
    getHolidays().then((rows) => live && setHolidays(rows));
    return () => {
      live = false;
    };
  }, [showHolidays, holidays]);
  const toggleHolidays = () => {
    setShowHolidays((v) => {
      write(STORE.holidays, v ? "0" : "1");
      return !v;
    });
    replay("nav-filter");
  };
  const toggleDoneTasks = () => {
    setShowDoneTasks((v) => {
      write(STORE.doneTasks, v ? "0" : "1");
      return !v;
    });
  };
  // Shrinking past the wide layout turns the panels into drawers; they start closed, as on load.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1199.98px)");
    const onChange = () => {
      if (!mq.matches) return;
      setSideOpen(false);
      setTasksOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // The grid's column changes width without a window resize, which FullCalendar would not notice.
  useEffect(() => {
    calendarApi?.updateSize();
  }, [sideOpen, tasksOpen, calendarApi]);

  const closeQuickAdd = () => {
    calendarApi?.unselect();
    setQuickAdd(null);
  };
  const reselect = (selection: DateSelection) => {
    setQuickAdd((q) => q && { ...q, selection });
    calendarApi?.select(selection);
  };

  const drawn = useMemo(() => expandSeries(events, new Date(visibleRange.start), new Date(visibleRange.end)), [events, visibleRange]);
  const visibleEvents = useMemo(() => drawn.filter((e) => !hidden.has(e.color ?? "blue")), [drawn, hidden]);
  const busyDays = useMemo(() => {
    const days = new Set<string>();
    for (const e of drawn) days.add(dayKey(new Date(e.start)));
    for (const t of tasks) if (!t.done) days.add(t.dueDate);
    return days;
  }, [drawn, tasks]);

  // ---- Keyboard ----
  const anyOverlay = Boolean(quickAdd || peek || dialog || showKeys || searchOpen);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || anyOverlay) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;

      const option = VIEW_OPTIONS.find((o) => o.key === event.key.toLowerCase());
      if (option) changeView(option.value);
      else if (event.key === "t" || event.key === "T") goToday();
      else if (event.key === "ArrowLeft") goPrev();
      else if (event.key === "ArrowRight") goNext();
      else if (event.key === "n" || event.key === "N" || event.key === "c" || event.key === "C") setDialog({ values: newEventValues() });
      else if (event.key === "?") setShowKeys(true);
      else if (event.key === "/") setSearchOpen(true);
      else return;
      event.preventDefault();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  });

  const peekEvent =
    peek?.kind === "event" ? (drawn.find((e) => e.id === peek.id) ?? (searchHit?.id === peek.id ? searchHit : undefined)) : undefined;
  // Edits and copies act on the stored event, the whole series for a repeating one.
  const stored = (e: CalendarEventInput): CalendarEventInput => {
    if (!e.seriesId) return e;
    const row = events.find((x) => x.id === e.seriesId);
    return row ?? { ...e, id: e.seriesId, seriesId: undefined, occurrence: undefined };
  };
  const peekTask = peek?.kind === "task" ? tasks.find((t) => t.id === peek.id) : undefined;

  const dismissHint = () => {
    setHintOpen(false);
    write(STORE.hint, "1");
  };

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const pickDate = (d: Date) => {
    const v = calendarApi?.view;
    if (v && (d < v.activeStart || d >= v.activeEnd)) replay(d > v.activeStart ? "nav-next" : "nav-prev");
    calendarApi?.gotoDate(d);
    if (narrow()) setSideOpen(false);
  };

  return (
    <div className={`card rounded shadow-sm cal-card cal-app${sideOpen ? " is-side-open" : ""}${tasksOpen ? " is-tasks-open" : ""}`}>
      <header className="cal-head">
        <button type="button" className="cal-icon-btn" onClick={toggleSide} aria-expanded={sideOpen} aria-controls="cal-side" aria-label="Menu utama" title="Menu utama">
          <FiMenu aria-hidden />
        </button>
        <button type="button" className="btn btn-sm btn-outline-primary cal-today" onClick={goToday} disabled={!calendarApi} title={`Hari ini (T) · ${new Date().toLocaleDateString("id-ID", { weekday: "long", month: "long", day: "numeric" })}`}>
          Hari ini
        </button>
        <button type="button" className="cal-icon-btn" onClick={goPrev} disabled={!calendarApi} aria-label="Periode sebelumnya" title="Sebelumnya (←)">
          <FiChevronLeft aria-hidden />
        </button>
        <button type="button" className="cal-icon-btn" onClick={goNext} disabled={!calendarApi} aria-label="Periode berikutnya" title="Berikutnya (→)">
          <FiChevronRight aria-hidden />
        </button>
        <h2 className="cal-title" aria-live="polite">{rangeTitle}</h2>
        <div className="cal-head-end">
          {searchOpen ? (
            <EventSearch
              onClose={closeSearch}
              onPick={(ev, at) => {
                setSearchOpen(false);
                setSearchHit(ev);
                pickDate(new Date(ev.start));
                setPeek({ kind: "event", id: ev.id, at });
              }}
            />
          ) : (
            <button type="button" className="cal-icon-btn" onClick={() => setSearchOpen(true)} disabled={!calendarApi} aria-label="Cari acara" title="Cari (/)">
              <FiSearch aria-hidden />
            </button>
          )}
          <button type="button" className="cal-icon-btn d-none d-md-inline-flex" onClick={() => setShowKeys(true)} aria-label="Pintasan keyboard" title="Pintasan keyboard (?)">
            <FiHelpCircle aria-hidden />
          </button>
          {!isPhone && (
            <ViewMenu
              view={view}
              options={VIEW_OPTIONS}
              onPick={changeView}
              toggles={[
                { label: "Tampilkan akhir pekan", on: weekends, onToggle: toggleWeekends },
                { label: "Tampilkan tugas selesai", on: showDoneTasks, onToggle: toggleDoneTasks },
              ]}
            />
          )}
          <button
            type="button"
            className={`cal-icon-btn${tasksOpen ? " is-on" : ""}`}
            onClick={() => toggleTasksPanel()}
            aria-pressed={tasksOpen}
            aria-label="Tugas"
            title={tasksOpen ? "Sembunyikan tugas" : "Tampilkan tugas"}
          >
            <FiCheckSquare aria-hidden />
          </button>
        </div>
      </header>

      <aside id="cal-side" className="cal-side" aria-label="Sidebar kalender">
        <CreateMenu onEvent={() => setDialog({ values: newEventValues() })} onTask={() => toggleTasksPanel(true)} />
        {!isPhone && <MonthPicker anchor={viewStart} shown={view === "dayGridMonth" || view === "multiMonthYear" ? null : shown} busyDays={busyDays} onPick={pickDate} />}
        <section className="cal-cals" aria-labelledby="cal-cals-h">
          <h3 id="cal-cals-h" className="cal-cals-h">Kalenderku</h3>
          {EVENT_COLOR_KEYS.map((c) => (
            <label key={c} className="cal-cal">
              <input type="checkbox" checked={!hidden.has(c)} onChange={() => toggleCategory(c)} style={{ ["--cal" as string]: EVENT_COLORS[c] }} />
              <span>{EVENT_CATEGORY[c]}</span>
            </label>
          ))}
          <label className="cal-cal">
            <input type="checkbox" checked={showTasks} onChange={toggleTasks} style={{ ["--cal" as string]: "var(--app-primary)" }} />
            <span>Tugas</span>
          </label>
        </section>
        <section className="cal-cals" aria-labelledby="cal-other-h">
          <h3 id="cal-other-h" className="cal-cals-h">Kalender lain</h3>
          <label className="cal-cal">
            <input type="checkbox" checked={showHolidays} onChange={toggleHolidays} style={{ ["--cal" as string]: "var(--app-holiday)" }} />
            <span>Hari libur di Indonesia</span>
          </label>
          {showHolidays && holidays?.length === 0 && <p className="cal-cals-note">Hari libur tidak bisa dimuat sekarang.</p>}
        </section>
      </aside>
      {/* On narrow screens an open panel is a drawer; a tap beside it closes it. */}
      {(sideOpen || tasksOpen) && (
        <div
          className="cal-scrim"
          onClick={() => {
            setSideOpen(false);
            setTasksOpen(false);
          }}
          aria-hidden
        />
      )}

      <main className="cal-main">
        {hintOpen && (
          <div className="cal-hint" role="note">
            <span>
              <strong>Tip:</strong>{" "}
              {isPhone
                ? "pilih hari di bawah untuk melihat rencananya, lalu ketuk + untuk menambah acara."
                : "seret melintasi jam untuk menambah acara, seret acara untuk memindahkannya, klik tanggal untuk membuka hari itu. Tekan ? untuk pintasan."}
            </span>
            <button type="button" className="btn btn-sm btn-outline-primary border-0" onClick={dismissHint} aria-label="Tutup tip">
              <FiX aria-hidden />
            </button>
          </div>
        )}
        {isPhone && (
          <WeekStrip
            selected={viewStart}
            busyDays={busyDays}
            onPick={(d) => {
              if (dayKey(d) !== dayKey(viewStart)) replay(d > viewStart ? "nav-next" : "nav-prev");
              calendarApi?.gotoDate(d);
              if (view !== "listDay") changeView("listDay");
            }}
          />
        )}
        <div className={isRangePending ? "cal-grid is-loading" : "cal-grid"}>
          <div className="cal-anim" ref={animRef}>
            <CalendarView
              highlightId={landedId}
              onCalendarApi={handleCalendarApi}
              events={visibleEvents}
              tasks={showTasks ? tasks : []}
              initialView={view}
              // Phones pick single days from the strip, so a hidden Saturday would show an empty list.
              weekends={weekends || isPhone}
              showDoneTasks={showDoneTasks}
              holidays={showHolidays && holidays ? holidays : undefined}
              onRangeChange={refetch}
              onViewChange={({ title, type, currentStart, currentEnd }) => {
                setRangeTitle(title);
                setView(type);
                setViewStart(currentStart);
                setShown({ start: currentStart, end: currentEnd });
              }}
              onDateSelect={(selection, at) => {
                // The block stays on the grid while the card is open, the way a draft event shows. A pick
                // made by the card itself (no pointer) keeps the card where it is.
                setQuickAdd((prev) => {
                  const where = at ?? prev?.at;
                  return where ? { selection, at: where } : prev;
                });
              }}
              onEventClick={(id, at) => setPeek({ kind: "event", id, at })}
              onTaskClick={(id, at) => setPeek({ kind: "task", id, at })}
              onEventMove={handleMove}
            />
          </div>
        </div>
      </main>

      {isPhone && (
        <button type="button" className="cal-fab" onClick={() => setDialog({ values: newEventValues() })} aria-label="Acara baru">
          <FiPlus aria-hidden />
        </button>
      )}

      {tasksOpen && (
        <TasksPanel
          today={today}
          version={tasksVersion}
          onChanged={() => refetch(currentRange.current, true)}
          onClose={() => toggleTasksPanel(false)}
        />
      )}

      {quickAdd && (
        <QuickAdd
          selection={quickAdd.selection}
          at={quickAdd.at}
          onClose={closeQuickAdd}
          onSelectionChange={reselect}
          onTaskCreated={(title) => {
            closeQuickAdd();
            toast.success(`Tugas "${title}" ditambahkan`);
            refreshAll();
          }}
          onCreated={(title, id) => {
            closeQuickAdd();
            land(id);
            toast.success(`"${title}" ditambahkan`);
            refreshAll();
          }}
          onMoreOptions={(values) => {
            closeQuickAdd();
            setDialog({ values });
          }}
        />
      )}

      {peekEvent && peek && (
        <EventPeek
          event={peekEvent}
          at={peek.at}
          now={now}
          onClose={() => setPeek(null)}
          onEdit={() => {
            setPeek(null);
            setDialog({ values: { ...stored(peekEvent) } });
          }}
          onDuplicate={() => {
            setPeek(null);
            setDialog({ values: { ...stored(peekEvent), id: undefined, title: `${peekEvent.title} (salinan)` }, heading: "Duplikat acara" });
          }}
          onDelete={(scope) => deleteFromPeek(peekEvent, scope)}
        />
      )}

      {peekTask && peek && <TaskPeek task={peekTask} at={peek.at} pending={isPending} onClose={() => setPeek(null)} onToggle={() => toggleTask(peekTask)} />}

      {dialog && (
        <EventFormDialog
          initialValues={dialog.values}
          heading={dialog.heading}
          onClose={() => setDialog(null)}
          onSaved={(id) => {
            land(id);
            refreshAll();
          }}
          onDeleted={handleDeleted}
        />
      )}

      {showKeys && <ShortcutsDialog onClose={() => setShowKeys(false)} />}
    </div>
  );
}
