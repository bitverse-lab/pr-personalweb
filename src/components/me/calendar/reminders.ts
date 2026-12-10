// Event notifications. Pure helpers plus the browser permission prompt; the scheduler is
// ReminderWatcher. Client-only: imported by client components.

export const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 0, label: "Saat acara dimulai" },
  { minutes: 5, label: "5 menit sebelumnya" },
  { minutes: 10, label: "10 menit sebelumnya" },
  { minutes: 30, label: "30 menit sebelumnya" },
  { minutes: 60, label: "1 jam sebelumnya" },
  { minutes: 1440, label: "1 hari sebelumnya" },
];

export function reminderLabel(minutes: number): string {
  const known = REMINDER_OPTIONS.find((o) => o.minutes === minutes);
  if (known) return known.label;
  if (minutes % 1440 === 0) return `${minutes / 1440} hari sebelumnya`;
  if (minutes % 60 === 0) return `${minutes / 60} jam sebelumnya`;
  return `${minutes} menit sebelumnya`;
}

/** Asks once, when a reminder is first chosen: a prompt on page load would be refused out of hand. */
export function askNotificationPermission() {
  if (typeof window !== "undefined" && "Notifikasi" in window && Notification.permission === "default") {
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
