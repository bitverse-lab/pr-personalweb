// Event notifications. Pure helpers plus the browser permission prompt; the scheduler is
// ReminderWatcher. Client-only: imported by client components.

export const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 0, label: "At time of event" },
  { minutes: 5, label: "5 minutes before" },
  { minutes: 10, label: "10 minutes before" },
  { minutes: 30, label: "30 minutes before" },
  { minutes: 60, label: "1 hour before" },
  { minutes: 1440, label: "1 day before" },
];

export function reminderLabel(minutes: number): string {
  const known = REMINDER_OPTIONS.find((o) => o.minutes === minutes);
  if (known) return known.label;
  if (minutes % 1440 === 0) return `${minutes / 1440} days before`;
  if (minutes % 60 === 0) return `${minutes / 60} hours before`;
  return `${minutes} minutes before`;
}

/** Asks once, when a reminder is first chosen: a prompt on page load would be refused out of hand. */
export function askNotificationPermission() {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission();
  }
}

export interface DueReminder {
  key: string;
  title: string;
  start: Date;
  fireAt: Date;
}

/**
 * Reminders whose moment has come but is at most `graceMs` old, so a tab that slept through one
 * still shows it shortly after, while one from hours ago does not pop up out of nowhere.
 */
export function dueReminders(
  occurrences: { id: string; title: string; start: string; reminderMinutes?: number | null }[],
  now: Date,
  fired: ReadonlySet<string>,
  graceMs = 10 * 60_000
): DueReminder[] {
  const out: DueReminder[] = [];
  for (const o of occurrences) {
    if (o.reminderMinutes == null) continue;
    const start = new Date(o.start);
    const fireAt = new Date(start.getTime() - o.reminderMinutes * 60_000);
    const key = `${o.id}|${o.start}|${o.reminderMinutes}`;
    const age = now.getTime() - fireAt.getTime();
    if (age >= 0 && age <= graceMs && !fired.has(key)) out.push({ key, title: o.title, start, fireAt });
  }
  return out;
}
