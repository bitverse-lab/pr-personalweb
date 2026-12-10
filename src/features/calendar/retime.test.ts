import { describe, expect, it } from "vitest";
import { containsPattern, formatLength, retime } from "./format";

// Local wall-clock instants, so the test holds in any machine timezone.
const at = (h: number, m = 0, day = 8) => new Date(2026, 11, day, h, m).toISOString();
const sel = { start: at(9), end: at(11), allDay: false };

describe("retime", () => {
  it("moving the start keeps the length", () => {
    expect(retime(sel, { start: 13 * 60 + 30 })).toEqual({ start: at(13, 30), end: at(15, 30), allDay: false });
  });

  it("a new end on the same day changes only the end", () => {
    expect(retime(sel, { end: 10 * 60 + 15 })).toEqual({ start: at(9), end: at(10, 15), allDay: false });
  });

  it("an end at or before the start becomes a 15-minute slot", () => {
    expect(retime(sel, { end: 8 * 60 }).end).toBe(at(9, 15));
  });

  it("all day covers the whole day with an exclusive end, and leaving it picks 9 to 10", () => {
    const allDay = retime(sel, { allDay: true });
    expect(allDay).toEqual({ start: at(0), end: at(0, 0, 9), allDay: true });
    expect(retime(allDay, { allDay: false })).toEqual({ start: at(9), end: at(10), allDay: false });
  });
});

describe("formatLength", () => {
  it("says minutes under an hour and hours above", () => {
    expect(formatLength(45)).toBe("45 menit");
    expect(formatLength(60)).toBe("1 jam");
    expect(formatLength(90)).toBe("1.5 jam");
  });
});

describe("containsPattern", () => {
  it("wraps text and escapes LIKE wildcards", () => {
    expect(containsPattern("gym")).toBe("%gym%");
    expect(containsPattern(String.raw`50%_off\x`)).toBe(String.raw`%50\%\_off\\x%`);
  });
});
