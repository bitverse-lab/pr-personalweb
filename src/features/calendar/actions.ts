"use server";

import { revalidatePath, unstable_cache } from "next/cache";
import { requireUserId } from "@/server/auth";
import { calendarService } from "@/server/services/calendar-service";
import { taskService } from "@/server/services/task-service";
import {
  calendarRangeSchema,
  createEventSchema,
  updateEventSchema,
  moveEventSchema,
  eventIdSchema,
  conflictCheckSchema,
  eventSearchSchema,
  occurrenceSchema,
  type CalendarRange,
} from "./schema";
import type { ActionResult } from "@/types/action-result";
import type { CalendarTask } from "./format";
import { toCalendarEventInput } from "./mappers";
import { HOLIDAY_FEED_URL, parseHolidays, type Holiday } from "./holidays";

function revalidateCalendar() {
  revalidatePath("/me/calendar");
  revalidatePath("/me");
}

// --- Queries ---

export async function getCalendarEvents(range: CalendarRange) {
  const userId = await requireUserId();
  const parsed = calendarRangeSchema.parse(range);
  return calendarService.getEvents(userId, parsed);
}

// Tasks with a due date inside the visible range. The range arrives as local ISO strings
// ("2026-11-01T00:00:00+07:00"), so the first ten characters are already the local date.
export async function getCalendarTasks(range: CalendarRange): Promise<CalendarTask[]> {
  const userId = await requireUserId();
  const parsed = calendarRangeSchema.parse(range);
  const rows = await taskService.getDueBetween(userId, parsed.start.slice(0, 10), parsed.end.slice(0, 10));
  return rows.map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate!, done: t.status === "done" }));
}

// Events and dated tasks in one call: Server Actions from the client run one after another, so two
// separate calls cost two full round trips.
export async function getCalendarRange(range: CalendarRange) {
  const [events, tasks] = await Promise.all([getCalendarEvents(range), getCalendarTasks(range)]);
  return { events, tasks };
}

export async function checkEventConflicts(
  input: unknown
): Promise<ActionResult<{ id: string; title: string; start: string; end: string }[]>> {
  const userId = await requireUserId();
  const parsed = conflictCheckSchema.safeParse(input);
  if (!parsed.success) return { ok: true, data: [] };
  const rows = await calendarService.conflicts(userId, parsed.data.start, parsed.data.end, parsed.data.excludeId);
  return { ok: true, data: rows.map((e) => ({ id: e.id, title: e.title, start: e.startAt.toISOString(), end: e.endAt.toISOString() })) };
}

export async function searchEvents(query: unknown) {
  const userId = await requireUserId();
  const parsed = eventSearchSchema.safeParse(query);
  if (!parsed.success) return [];
  const rows = await calendarService.search(userId, parsed.data);
  return rows.map(toCalendarEventInput);
}

// The feed changes a few times a year; a day-old copy is fine. Inside the cache a failure throws, so
// it is never stored, and the caller turns it into "no holidays" rather than a broken calendar.
const loadHolidays = unstable_cache(
  async () => {
    const res = await fetch(HOLIDAY_FEED_URL, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Feed hari libur menjawab ${res.status}`);
    const holidays = parseHolidays(await res.text());
    if (holidays.length === 0) throw new Error("Feed hari libur kosong");
    return holidays;
  },
  ["calendar-holidays-id"],
  { revalidate: 86_400 }
);

// Events whose notification may come up soon. The window is wide (reminders reach a day ahead);
// the browser expands repeats and decides what is due.
export async function getReminderEvents() {
  const userId = await requireUserId();
  const now = Date.now();
  const rows = await calendarService.withReminders(userId, new Date(now - 3_600_000).toISOString(), new Date(now + 2 * 86_400_000).toISOString());
  return rows.map(toCalendarEventInput);
}

export async function getHolidays(): Promise<Holiday[]> {
  await requireUserId();
  try {
    return await loadHolidays();
  } catch {
    return [];
  }
}

// --- Mutations ---

export async function createEvent(input: unknown): Promise<ActionResult<unknown>> {
  const userId = await requireUserId();
  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const event = await calendarService.create(userId, parsed.data);
  revalidateCalendar();
  return { ok: true, data: event };
}

export async function updateEvent(input: unknown): Promise<ActionResult<unknown>> {
  const userId = await requireUserId();
  const parsed = updateEventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { id, ...rest } = parsed.data;
  const event = await calendarService.update(userId, id, rest);
  if (!event) return { ok: false, error: "Acara tidak ditemukan" };
  revalidateCalendar();
  return { ok: true, data: event };
}

/** Deletes (skip) or restores one occurrence of a repeating event. */
export async function skipOccurrence(input: unknown): Promise<ActionResult<null>> {
  const userId = await requireUserId();
  const parsed = occurrenceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  const event = await calendarService.skipOccurrence(userId, parsed.data.id, parsed.data.occurrence, parsed.data.skip);
  if (!event) return { ok: false, error: "Acara tidak ditemukan" };
  revalidateCalendar();
  return { ok: true, data: null };
}

export async function moveEvent(input: unknown): Promise<ActionResult<unknown>> {
  const userId = await requireUserId();
  const parsed = moveEventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { id, ...rest } = parsed.data;
  const event = await calendarService.move(userId, id, rest);
  if (!event) return { ok: false, error: "Acara tidak ditemukan" };
  revalidateCalendar();
  return { ok: true, data: event };
}

export async function deleteEvent(id: string): Promise<ActionResult<unknown>> {
  const userId = await requireUserId();
  const parsed = eventIdSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Acara tidak valid" };
  const event = await calendarService.delete(userId, parsed.data.id);
  if (!event) return { ok: false, error: "Acara tidak ditemukan" };
  revalidateCalendar();
  return { ok: true, data: event };
}
