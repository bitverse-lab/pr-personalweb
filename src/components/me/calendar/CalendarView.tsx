"use client";

import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import idLocale from "@fullcalendar/core/locales/id";
import type { CalendarApi, DatesSetArg, EventClickArg, EventContentArg, EventDropArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import multiMonthPlugin from "@fullcalendar/multimonth";
import interactionPlugin from "@fullcalendar/interaction";
import { FiCheckSquare, FiSquare } from "react-icons/fi";
import { eventColorHex } from "@/features/calendar/colors";
import type { EventColor } from "@/db/schema/productivity";
import { addDays, type CalendarTask } from "@/features/calendar/format";
import type { Holiday } from "@/features/calendar/holidays";

export type CalendarViewMode = "dayGridMonth" | "timeGridWeek" | "timeGridFourDay" | "timeGridDay" | "multiMonthYear" | "listSchedule" | "listDay";

export interface CalendarEventInput {
  id: string;
  title: string;
  description?: string | null;
  location?: string | null;
  start: string;
  end: string;
  allDay: boolean;
  color?: EventColor | null;
  /** RRULE of a repeating event (see features/calendar/recurrence.ts); null for a one-off. */
  recurrence?: string | null;
  /** Starts (ISO) of occurrences deleted one by one. */
  exdates?: string[];
  reminderMinutes?: number | null;
  /** On a drawn occurrence of a repeating event: the stored event's id and this occurrence's start. */
  seriesId?: string;
  occurrence?: string;
}

/** Where on screen something happened, so a popover can open beside it. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export interface EventMove {
  id: string;
  start: string;
  end: string;
  allDay: boolean;
  /** The event's times before the drag, for Undo. */
  previous: { start: string; end: string; allDay: boolean };
}

export interface CalendarViewProps {
  events: CalendarEventInput[];
  /** An event that just landed (created, moved, restored), drawn with a one-shot highlight. */
  highlightId?: string | null;
  tasks: CalendarTask[];
  initialView: CalendarViewMode;
  /** Saturday and Sunday columns; off gives a five-day working week. */
  weekends: boolean;
  /** Ticked-off tasks stay on the grid, struck through. */
  showDoneTasks: boolean;
  /** Public holidays, drawn first in the all-day row; not clickable or draggable. */
  holidays?: Holiday[];
  onCalendarApi: (api: CalendarApi | null) => void;
  onRangeChange: (range: { start: string; end: string }) => void;
  /** The visible range as FullCalendar words it ("November 2026"), plus the view and its first day. */
  onViewChange?: (view: { title: string; type: CalendarViewMode; currentStart: Date; currentEnd: Date }) => void;
  /** `at` is null when the pick came from code (the quick-add card re-selecting), not a pointer. */
  onDateSelect: (selection: { start: string; end: string; allDay: boolean }, at: ScreenPoint | null) => void;
  onEventClick: (eventId: string, at: ScreenPoint) => void;
  onTaskClick: (taskId: string, at: ScreenPoint) => void;
  onEventMove: (move: EventMove, revert: () => void) => void;
}

const TASK_PREFIX = "task:";
const HOLIDAY_PREFIX = "holiday:";

function handleMove(arg: EventDropArg | EventResizeDoneArg, onEventMove: CalendarViewProps["onEventMove"]) {
  const { event, oldEvent } = arg;
  if (!event.start || !oldEvent.start) return;
  onEventMove(
    {
      id: event.id,
      start: event.start.toISOString(),
      end: (event.end ?? event.start).toISOString(),
      allDay: event.allDay,
      previous: {
        start: oldEvent.start.toISOString(),
        end: (oldEvent.end ?? oldEvent.start).toISOString(),
        allDay: oldEvent.allDay,
      },
    },
    arg.revert
  );
}

// Below the clicked element, or at the pointer when there is no element (a drag selection).
function pointFrom(el: HTMLElement | null, js?: MouseEvent | null): ScreenPoint {
  if (el) {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.bottom };
  }
  if (js) return { x: js.clientX, y: js.clientY };
  return { x: window.innerWidth / 2, y: window.innerHeight / 3 };
}

function renderContent(arg: EventContentArg) {
  // `true` asks FullCalendar for its default rendering; undefined would render an empty chip.
  if (arg.event.extendedProps.kind !== "task") return true;
  const done = Boolean(arg.event.extendedProps.done);
  const Icon = done ? FiCheckSquare : FiSquare;
  return (
    <span className="cal-task-chip">
      <Icon aria-hidden />
      <span className="cal-task-title">{arg.event.title}</span>
    </span>
  );
}

const CalendarView = function CalendarView({
  events,
  highlightId,
  tasks,
  initialView,
  weekends,
  showDoneTasks,
  holidays = [],
  onCalendarApi,
  onRangeChange,
  onViewChange,
  onDateSelect,
  onEventClick,
  onTaskClick,
  onEventMove,
}: CalendarViewProps) {
  const calendarRef = useRef<FullCalendar>(null);
  // Week/day grids get a fixed height (opening at 07:00) instead of a page-long column from midnight.
  const [timeGrid, setTimeGrid] = useState(initialView.startsWith("timeGrid"));

  // scrollTime only applies at render, before the fixed height exists; re-apply it once the grid can scroll.
  useEffect(() => {
    if (timeGrid) calendarRef.current?.getApi().scrollToTime("07:00:00");
  }, [timeGrid]);

  useEffect(() => {
    onCalendarApi(calendarRef.current?.getApi() ?? null);
    return () => onCalendarApi(null);
  }, [onCalendarApi]);

  return (
    <FullCalendar
      ref={calendarRef}
      plugins={[dayGridPlugin, timeGridPlugin, listPlugin, multiMonthPlugin, interactionPlugin]}
      initialView={initialView}
      headerToolbar={false}
      locale={idLocale}
      // The Indonesian locale starts weeks on Monday; the week strip and mini calendars start on Sunday.
      firstDay={0}
      height={timeGrid ? 760 : "auto"}
      scrollTime="07:00:00"
      eventDisplay="block"
      dayMaxEvents={3}
      nowIndicator
      fixedWeekCount={false}
      views={{
        timeGrid: { dayHeaderFormat: { weekday: "short", day: "numeric" } },
        timeGridFourDay: { type: "timeGrid", duration: { days: 4 } },
        // Schedule: a running list from the chosen day, a month at a time.
        listSchedule: { type: "list", duration: { days: 30 } },
        multiMonthYear: { multiMonthMaxColumns: 4, multiMonthMinWidth: 210, dayMaxEvents: 1 },
      }}
      // Day numbers and headers open that day, as in a paper planner's index.
      navLinks
      weekends={weekends}
      selectable
      selectMirror
      // The picked block stays drawn while the quick-add card (outside the grid) is in use.
      unselectCancel=".cal-pop"
      editable
      eventStartEditable
      eventDurationEditable
      events={[
        ...events.map(({ id, title, start, end, allDay, color, seriesId }) => ({
          id,
          title,
          start,
          end,
          allDay,
          // shortcut: an occurrence of a repeating event cannot be dragged; it is edited as a series.
          // Upgrade with a "this event / all events" choice on drop if moving one occurrence is wanted.
          ...(seriesId && { editable: false }),
          // A tint of the event colour reads as a label, not a shout; the full colour stays on the edge bar.
          backgroundColor: `color-mix(in srgb, ${eventColorHex(color)} 14%, white)`,
          borderColor: eventColorHex(color),
          extendedProps: { order: 0 },
          classNames: id === highlightId ? ["is-landed"] : [],
        })),
        ...holidays.map((h) => ({
          id: `${HOLIDAY_PREFIX}${h.date}:${h.title}`,
          title: h.title,
          start: h.date,
          end: h.end,
          allDay: true,
          editable: false,
          classNames: h.observance ? ["cal-holiday", "is-observance"] : ["cal-holiday"],
          extendedProps: { kind: "holiday", order: -1 },
        })),
        // Dated tasks sit in the all-day row as checklist chips, after the day's events. Finished ones
        // only when asked for ("Show completed tasks"). Moved from Tasks, not dragged here.
        ...tasks.filter((t) => showDoneTasks || !t.done).map((t) => ({
          id: `${TASK_PREFIX}${t.id}`,
          title: t.title,
          start: t.dueDate,
          allDay: true,
          editable: false,
          classNames: t.done ? ["cal-task", "is-done"] : ["cal-task"],
          extendedProps: { kind: "task", done: t.done, order: 1 },
        })),
      ]}
      eventContent={renderContent}
      eventDidMount={(arg) => {
        // Holiday names are long and the chip truncates them; the full name shows on hover.
        if (arg.event.id.startsWith(HOLIDAY_PREFIX)) arg.el.title = arg.event.title;
      }}
      eventOrder="order,start,-duration,allDay,title"
      datesSet={(arg: DatesSetArg) => {
        onRangeChange({ start: arg.startStr, end: arg.endStr });
        onViewChange?.({ title: arg.view.title, type: arg.view.type as CalendarViewMode, currentStart: arg.view.currentStart, currentEnd: arg.view.currentEnd });
        setTimeGrid(arg.view.type.startsWith("timeGrid"));
      }}
      select={(arg) => {
        // Full instants, never startStr: an all-day selection's startStr is a bare "2027-02-15".
        onDateSelect({ start: arg.start.toISOString(), end: arg.end.toISOString(), allDay: arg.allDay }, arg.jsEvent ? pointFrom(null, arg.jsEvent) : null);
      }}
      eventClick={(arg: EventClickArg) => {
        arg.jsEvent.preventDefault();
        // A holiday is a label on the day, so clicking it acts like clicking that day.
        if (arg.event.id.startsWith(HOLIDAY_PREFIX)) {
          const start = arg.event.start!;
          onDateSelect({ start: start.toISOString(), end: addDays(start, 1).toISOString(), allDay: true }, pointFrom(arg.el, arg.jsEvent));
          return;
        }
        const at = pointFrom(arg.el, arg.jsEvent);
        if (arg.event.id.startsWith(TASK_PREFIX)) onTaskClick(arg.event.id.slice(TASK_PREFIX.length), at);
        else onEventClick(arg.event.id, at);
      }}
      eventDrop={(arg: EventDropArg) => handleMove(arg, onEventMove)}
      eventResize={(arg: EventResizeDoneArg) => handleMove(arg, onEventMove)}
    />
  );
};

export type { CalendarApi };
export default CalendarView;
