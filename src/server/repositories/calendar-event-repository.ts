import { and, asc, eq, gt, gte, ilike, isNotNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { calendarEvents } from "@/db/schema";
import type { EventColor } from "@/db/schema/productivity";

export interface CalendarEventValues {
  title: string;
  description?: string;
  location?: string;
  start: string;
  end: string;
  allDay?: boolean;
  color?: EventColor | null;
  recurrence?: string | null;
  reminderMinutes?: number | null;
}

export const calendarEventRepository = {
  // Overlap semantics, not a naive BETWEEN: an event that starts before the visible
  // range but ends inside it (or spans across it entirely) must still show up. A repeating event that
  // began before the range end may have occurrences inside it; the client expands those.
  findManyByUserInRange(userId: string, start: string, end: string, limit?: number) {
    return db.query.calendarEvents.findMany({
      where: and(
        eq(calendarEvents.userId, userId),
        lte(calendarEvents.startAt, new Date(end)),
        or(gte(calendarEvents.endAt, new Date(start)), isNotNull(calendarEvents.recurrence))
      ),
      orderBy: [asc(calendarEvents.startAt)],
      limit,
    });
  },

  // Events with a reminder that may start in [start, end): one-offs by their start, repeating ones
  // whenever they began before the end.
  findWithReminders(userId: string, start: string, end: string) {
    return db.query.calendarEvents.findMany({
      where: and(
        eq(calendarEvents.userId, userId),
        isNotNull(calendarEvents.reminderMinutes),
        lt(calendarEvents.startAt, new Date(end)),
        or(gte(calendarEvents.startAt, new Date(start)), isNotNull(calendarEvents.recurrence))
      ),
      orderBy: [asc(calendarEvents.startAt)],
      limit: 200,
    });
  },

  // Timed events that genuinely overlap [start, end): touching edges (one ends at 10:00, the next
  // starts at 10:00) are not a clash, and all-day events are context, not a double booking.
  findOverlapping(userId: string, start: string, end: string, excludeId?: string) {
    return db.query.calendarEvents.findMany({
      where: and(
        eq(calendarEvents.userId, userId),
        eq(calendarEvents.allDay, false),
        lt(calendarEvents.startAt, new Date(end)),
        gt(calendarEvents.endAt, new Date(start)),
        excludeId ? ne(calendarEvents.id, excludeId) : undefined
      ),
      orderBy: [asc(calendarEvents.startAt)],
      limit: 3,
    });
  },

  // Title, place or notes containing the text. `pattern` is already a LIKE pattern with its
  // wildcards escaped; see calendarService.search.
  search(userId: string, pattern: string, limit: number) {
    return db.query.calendarEvents.findMany({
      where: and(
        eq(calendarEvents.userId, userId),
        or(ilike(calendarEvents.title, pattern), ilike(calendarEvents.location, pattern), ilike(calendarEvents.description, pattern))
      ),
      orderBy: [asc(calendarEvents.startAt)],
      limit,
    });
  },

  findByIdForUser(id: string, userId: string) {
    return db.query.calendarEvents.findFirst({
      where: and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)),
    });
  },

  create(userId: string, values: CalendarEventValues) {
    return db
      .insert(calendarEvents)
      .values({
        userId,
        title: values.title,
        description: values.description,
        location: values.location,
        startAt: new Date(values.start),
        endAt: new Date(values.end),
        allDay: values.allDay ?? false,
        color: values.color ?? null,
        recurrence: values.recurrence ?? null,
        reminderMinutes: values.reminderMinutes ?? null,
      })
      .returning()
      .then((rows) => rows[0]);
  },

  update(id: string, userId: string, values: Partial<CalendarEventValues>) {
    return db
      .update(calendarEvents)
      .set({
        ...(values.title !== undefined && { title: values.title }),
        ...(values.description !== undefined && { description: values.description }),
        ...(values.location !== undefined && { location: values.location }),
        ...(values.start !== undefined && { startAt: new Date(values.start) }),
        ...(values.end !== undefined && { endAt: new Date(values.end) }),
        ...(values.allDay !== undefined && { allDay: values.allDay }),
        ...(values.color !== undefined && { color: values.color }),
        ...(values.recurrence !== undefined && { recurrence: values.recurrence }),
        ...(values.reminderMinutes !== undefined && { reminderMinutes: values.reminderMinutes }),
        updatedAt: new Date(),
      })
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .returning()
      .then((rows) => rows[0] ?? null);
  },

  // One statement, so two quick deletes of different occurrences cannot overwrite each other.
  setSkipped(id: string, userId: string, occurrence: string, skip: boolean) {
    const value = sql`to_jsonb(${occurrence}::text)`;
    return db
      .update(calendarEvents)
      .set({
        exdates: skip
          ? sql`case when ${calendarEvents.exdates} @> ${value} then ${calendarEvents.exdates} else ${calendarEvents.exdates} || ${value} end`
          : sql`${calendarEvents.exdates} - ${occurrence}::text`,
        updatedAt: new Date(),
      })
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId), isNotNull(calendarEvents.recurrence)))
      .returning()
      .then((rows) => rows[0] ?? null);
  },

  delete(id: string, userId: string) {
    return db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, userId)))
      .returning()
      .then((rows) => rows[0] ?? null);
  },
};
