// Pure date helpers for the calendar UI. No server imports: client components use these.

/** A dated task as the calendar shows it (a checklist chip on its due day). */
export interface CalendarTask {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day as "YYYY-MM-DD" (not UTC, which shifts the day for anyone east or west of Greenwich). */
/**
 * Sunday-first cells for the month containing `today` ("YYYY-MM-DD"): leading nulls, then every
 * day key. Built from the key alone, so it is the same on the server and in any browser timezone.
 */
export function monthGrid(today: string): (string | null)[] {
  const [y, m] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${today.slice(0, 7)}-${pad(d)}`);
  return cells;
}

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** ISO string in local time with its offset, e.g. "2026-11-10T09:00:00+07:00", the form FullCalendar hands out. */
export function localIso(date: Date): string {
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  return `${dayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

const time = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "numeric", minute: "2-digit" });

/**
 * When an event starts, said the way a person would: "now", "in 25 min", "in 2 h 10 min",
 * "tomorrow at 9:00 AM", "Fri at 6:00 PM", then a plain date beyond a week.
 */
export function relativeStart(start: Date, end: Date, now: Date): string {
  if (start <= now && now < end) return "sekarang";
  const minutes = Math.round((start.getTime() - now.getTime()) / 60000);
  if (minutes < 0) return "selesai";
  if (minutes < 60) return minutes <= 1 ? "dalam 1 menit" : `dalam ${minutes} menit`;
  const days = Math.round((startOfDay(start).getTime() - startOfDay(now).getTime()) / 86400000);
  if (days === 0) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `dalam ${h} jam` : `dalam ${h} jam ${m} menit`;
  }
  if (days === 1) return `besok pukul ${time(start)}`;
  if (days < 7) return `${start.toLocaleDateString("id-ID", { weekday: "short" })} pukul ${time(start)}`;
  return start.toLocaleDateString("id-ID", { month: "short", day: "numeric" });
}

/** "Tue, Nov 10 · 9:00 AM – 10:00 AM", "Tue, Nov 10 · All day", or a span across days. */
export function formatWhen(start: Date, end: Date, allDay: boolean): string {
  const day = (d: Date) => d.toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric" });
  if (allDay) {
    // All-day ends are exclusive (midnight after the last day).
    const lastDay = addDays(end, -1);
    return dayKey(lastDay) <= dayKey(start) ? `${day(start)} · Seharian` : `${day(start)} – ${day(lastDay)}`;
  }
  if (dayKey(start) === dayKey(end)) return `${day(start)} · ${time(start)} – ${time(end)}`;
  return `${day(start)} ${time(start)} – ${day(end)} ${time(end)}`;
}

/** A span picked on the grid, as the quick-add card edits it. */
export interface DateSelection {
  start: string;
  end: string;
  allDay: boolean;
}

const MINUTE = 60_000;
const atMinutes = (day: Date, minutes: number) => new Date(startOfDay(day).getTime() + minutes * MINUTE);
export const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

/**
 * Change a picked span the way the quick-add card offers it: the day stays, a new start keeps the
 * length, a new end never lands before the start, and leaving all-day picks a one-hour slot at 9.
 */
export function retime(sel: DateSelection, change: { start?: number; end?: number; allDay?: boolean }): DateSelection {
  const start = new Date(sel.start);
  const end = new Date(sel.end);
  if (change.allDay === true) {
    const day = startOfDay(start);
    return { start: day.toISOString(), end: addDays(day, 1).toISOString(), allDay: true };
  }
  if (change.allDay === false) {
    const from = atMinutes(start, 9 * 60);
    return { start: from.toISOString(), end: new Date(from.getTime() + 60 * MINUTE).toISOString(), allDay: false };
  }
  if (change.start !== undefined) {
    const from = atMinutes(start, change.start);
    return { start: from.toISOString(), end: new Date(from.getTime() + (end.getTime() - start.getTime())).toISOString(), allDay: false };
  }
  if (change.end !== undefined) {
    const to = atMinutes(start, change.end);
    const safe = to > start ? to : new Date(start.getTime() + 15 * MINUTE);
    return { start: sel.start, end: safe.toISOString(), allDay: false };
  }
  return sel;
}

/** "9:00 AM" for minutes after midnight, in the calendar's English wording. */
export function formatMinutes(minutes: number): string {
  return atMinutes(new Date(2000, 0, 1), minutes).toLocaleTimeString("id-ID", { hour: "numeric", minute: "2-digit" });
}

/** "30 min", "1 hr", "1.5 hr": the length shown beside each end time. */
export function formatLength(minutes: number): string {
  return minutes < 60 ? `${minutes} menit` : `${Number((minutes / 60).toFixed(2))} jam`;
}

/** A LIKE pattern matching `text` anywhere, literally: % _ and \ in typed text are not wildcards. */
export function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
}
