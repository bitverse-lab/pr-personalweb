import { describe, expect, it } from "vitest";
import { describeRule, expandSeries, formatRule, nthOfMonth, occurrences, parseRule, type Rule } from "./recurrence";
import { dayKey } from "./format";

const HOUR = 3_600_000;
// Local wall times: Tuesday 8 Dec 2026, 06:00.
const start = new Date(2026, 11, 8, 6, 0);
const days = (rule: Rule, from: Date, to: Date, ex?: Set<string>) => occurrences(start, HOUR, rule, from, to, ex).map(dayKey);
const rule = (text: string) => parseRule(text)!;

describe("parseRule / formatRule", () => {
  it("round-trips the menu's rules", () => {
    for (const r of ["FREQ=DAILY", "FREQ=WEEKLY;BYDAY=TU", "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "FREQ=MONTHLY;BYDAY=2TU", "FREQ=MONTHLY;BYDAY=-1FR", "FREQ=YEARLY", "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=5", "FREQ=DAILY;UNTIL=20270105"]) {
      expect(formatRule(rule(r))).toBe(r);
    }
  });

  it("refuses what it cannot draw", () => {
    for (const r of ["", "FREQ=HOURLY", "FREQ=DAILY;INTERVAL=0", "FREQ=DAILY;BYDAY=MO", "FREQ=MONTHLY;BYDAY=5MO", "FREQ=DAILY;COUNT=2;UNTIL=20270101", "FREQ=WEEKLY;BYDAY=XX"]) {
      expect(parseRule(r)).toBeNull();
    }
  });
});

describe("occurrences", () => {
  const dec = new Date(2026, 11, 1);
  const jan = new Date(2027, 0, 1);

  it("daily, with an interval and a deleted day", () => {
    const ex = new Set([new Date(2026, 11, 10, 6, 0).toISOString()]);
    expect(days(rule("FREQ=DAILY;INTERVAL=2"), dec, new Date(2026, 11, 15), ex)).toEqual(["2026-12-08", "2026-12-12", "2026-12-14"]);
  });

  it("weekly on several days, never before the start", () => {
    expect(days(rule("FREQ=WEEKLY;BYDAY=MO,TU,FR"), dec, new Date(2026, 11, 22))).toEqual(["2026-12-08", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-18", "2026-12-21"]);
  });

  it("counts from the first occurrence, even outside the range", () => {
    expect(days(rule("FREQ=WEEKLY;COUNT=3"), new Date(2026, 11, 20), jan)).toEqual(["2026-12-22"]);
  });

  it("stops after UNTIL, inclusive", () => {
    expect(days(rule("FREQ=DAILY;UNTIL=20261210"), dec, jan)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });

  it("monthly on the second Tuesday and on the last Friday", () => {
    expect(days(rule("FREQ=MONTHLY;BYDAY=2TU"), dec, new Date(2027, 3, 1))).toEqual(["2026-12-08", "2027-01-12", "2027-02-09", "2027-03-09"]);
    expect(days(rule("FREQ=MONTHLY;BYDAY=-1FR"), dec, new Date(2027, 2, 1))).toEqual(["2026-12-25", "2027-01-29", "2027-02-26"]);
  });

  it("monthly on day 31 skips short months", () => {
    const s = new Date(2027, 0, 31, 9);
    expect(occurrences(s, HOUR, rule("FREQ=MONTHLY"), s, new Date(2027, 5, 1)).map(dayKey)).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });

  it("keeps the wall-clock time and includes one already running at the range start", () => {
    const got = occurrences(start, 3 * HOUR, rule("FREQ=DAILY"), new Date(2026, 11, 9, 7, 0), new Date(2026, 11, 9, 23));
    expect(got.map((d) => [dayKey(d), d.getHours()])).toEqual([["2026-12-09", 6]]);
  });

  it("annually", () => {
    expect(days(rule("FREQ=YEARLY"), dec, new Date(2029, 0, 1))).toEqual(["2026-12-08", "2027-12-08", "2028-12-08"]);
  });
});

describe("describeRule", () => {
  it("words rules as Google Calendar does", () => {
    expect(describeRule(rule("FREQ=WEEKLY"), start)).toBe("Mingguan pada Selasa");
    expect(describeRule(rule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"), start)).toBe("Setiap hari kerja (Senin sampai Jumat)");
    expect(describeRule(rule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=5"), start)).toBe("Setiap 2 minggu pada Sen, Rab, 5 kali");
    expect(describeRule(rule("FREQ=MONTHLY;BYDAY=2TU"), start)).toBe("Bulanan pada Selasa kedua");
    expect(describeRule(rule("FREQ=YEARLY;UNTIL=20300101"), start)).toBe("Tahunan pada 8 Desember, sampai 1 Jan 2030");
  });

  it("knows the nth weekday of a date", () => {
    expect(nthOfMonth(start)).toEqual({ n: 2, day: "TU", last: false });
    expect(nthOfMonth(new Date(2026, 11, 29))).toEqual({ n: 5, day: "TU", last: true });
  });
});

describe("expandSeries", () => {
  it("draws occurrences with their own ids and leaves one-off events alone", () => {
    const once = { id: "a", start: start.toISOString(), end: new Date(start.getTime() + HOUR).toISOString() };
    const weekly = { ...once, id: "b", recurrence: "FREQ=WEEKLY", exdates: [new Date(2026, 11, 15, 6).toISOString()] };
    const got = expandSeries([once, weekly], new Date(2026, 11, 1), new Date(2026, 11, 23));
    expect(got.map((e) => e.id.split("@")[0])).toEqual(["a", "b", "b"]);
    expect(got.slice(1).map((e) => dayKey(new Date(e.start)))).toEqual(["2026-12-08", "2026-12-22"]);
    expect(got[2]).toMatchObject({ seriesId: "b", occurrence: got[2].start });
  });
});
