import { describe, expect, it } from "vitest";
import { dueReminders, reminderLabel } from "./reminders";

const now = new Date("2026-12-09T09:00:00Z");
const at = (min: number) => new Date(now.getTime() + min * 60_000).toISOString();

describe("dueReminders", () => {
  it("fires once the moment has come, within the grace window, and only once", () => {
    const list = [
      { id: "a", title: "Due now", start: at(10), reminderMinutes: 10 },
      { id: "b", title: "Not yet", start: at(31), reminderMinutes: 30 },
      { id: "c", title: "Too old", start: at(-20), reminderMinutes: 0 },
      { id: "d", title: "Slept through", start: at(-5), reminderMinutes: 0 },
      { id: "e", title: "No reminder", start: at(0), reminderMinutes: null },
    ];
    expect(dueReminders(list, now, new Set()).map((r) => r.title)).toEqual(["Due now", "Slept through"]);
    const fired = new Set(dueReminders(list, now, new Set()).map((r) => r.key));
    expect(dueReminders(list, now, fired)).toEqual([]);
  });
});

describe("reminderLabel", () => {
  it("words known and other offsets", () => {
    expect(reminderLabel(0)).toBe("Saat acara dimulai");
    expect(reminderLabel(120)).toBe("2 jam sebelumnya");
    expect(reminderLabel(2880)).toBe("2 hari sebelumnya");
    expect(reminderLabel(45)).toBe("45 menit sebelumnya");
  });
});
