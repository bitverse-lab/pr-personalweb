import { calendarEventRepository } from "@/server/repositories/calendar-event-repository";
import { containsPattern } from "@/features/calendar/format";
import type { CalendarRange, CreateEventInput, UpdateEventInput, MoveEventInput } from "@/features/calendar/schema";

const DEFAULT_DURATION_MS = 60 * 60 * 1000;

export const calendarService = {
  getEvents(userId: string, range: CalendarRange) {
    return calendarEventRepository.findManyByUserInRange(userId, range.start, range.end, range.limit);
  },

  create(userId: string, input: CreateEventInput) {
    return calendarEventRepository.create(userId, {
      ...input,
      end: input.end ?? new Date(new Date(input.start).getTime() + DEFAULT_DURATION_MS).toISOString(),
    });
  },

  update(userId: string, id: string, input: Omit<UpdateEventInput, "id">) {
    return calendarEventRepository.update(id, userId, input);
  },

  move(userId: string, id: string, input: Omit<MoveEventInput, "id">) {
    return calendarEventRepository.update(id, userId, input);
  },

  withReminders(userId: string, start: string, end: string) {
    return calendarEventRepository.findWithReminders(userId, start, end);
  },

  conflicts(userId: string, start: string, end: string, excludeId?: string) {
    return calendarEventRepository.findOverlapping(userId, start, end, excludeId);
  },

  search(userId: string, query: string) {
    return calendarEventRepository.search(userId, containsPattern(query), 50);
  },

  // The occurrence is normalised to the same ISO form the client compares against.
  skipOccurrence(userId: string, id: string, occurrence: string, skip: boolean) {
    return calendarEventRepository.setSkipped(id, userId, new Date(occurrence).toISOString(), skip);
  },

  delete(userId: string, id: string) {
    return calendarEventRepository.delete(id, userId);
  },
};
