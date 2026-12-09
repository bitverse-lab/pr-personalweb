import { describe, expect, it } from "vitest";
import { parseHolidays } from "./holidays";

const feed = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20270101",
  "DTEND;VALUE=DATE:20270102",
  "DESCRIPTION:Public holiday",
  "SUMMARY:New Year's Day",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20261225",
  "DESCRIPTION:Observance\\nTo hide observances",
  "SUMMARY:Christmas Eve\\, observed",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART:20261201T090000Z",
  "SUMMARY:Timed, skipped",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20270310",
  "DTEND;VALUE=DATE:20270312",
  "SUMMARY:Idul Fitri (folded",
  "  title)",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("parseHolidays", () => {
  it("reads all-day events, sorted, and skips timed ones", () => {
    expect(parseHolidays(feed)).toEqual([
      { date: "2026-12-25", end: "2026-12-26", title: "Christmas Eve, observed", observance: true },
      { date: "2027-01-01", end: "2027-01-02", title: "New Year's Day", observance: false },
      { date: "2027-03-10", end: "2027-03-12", title: "Idul Fitri (folded title)", observance: false },
    ]);
  });

  it("returns nothing for junk", () => {
    expect(parseHolidays("<html>not a calendar</html>")).toEqual([]);
  });
});
