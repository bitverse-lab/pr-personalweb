// Indonesian public holidays from Google's public holiday calendar (an iCalendar feed). Pure: the
// fetch lives in actions.ts so this file stays safe to import anywhere and easy to test.

export const HOLIDAY_FEED_URL =
  "https://calendar.google.com/calendar/ical/en.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics";

export interface Holiday {
  /** First day, YYYY-MM-DD. */
  date: string;
  /** Day after the last day, YYYY-MM-DD (exclusive, as in iCalendar). */
  end: string;
  title: string;
  /** True for observances, which are not days off. */
  observance: boolean;
}

const toDay = (v: string) => `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
const unescape = (v: string) => v.replace(/\\([,;\\nN])/g, (_, c: string) => (c === "n" || c === "N" ? " " : c));

/** Reads the all-day events of an iCalendar feed. Anything it does not understand is skipped. */
export function parseHolidays(ics: string): Holiday[] {
  // Long lines are folded: a line starting with a space continues the previous one.
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const out: Holiday[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT") {
      const start = cur?.DTSTART;
      if (cur && start && /^\d{8}$/.test(start) && cur.SUMMARY) {
        const end = cur.DTEND && /^\d{8}$/.test(cur.DTEND) ? cur.DTEND : null;
        const date = toDay(start);
        out.push({
          date,
          end: end ? toDay(end) : nextDay(date),
          title: unescape(cur.SUMMARY),
          observance: /observance/i.test(cur.DESCRIPTION ?? ""),
        });
      }
      cur = null;
    } else if (cur) {
      const colon = line.indexOf(":");
      if (colon < 0) continue;
      const name = line.slice(0, colon).split(";")[0];
      cur[name] = line.slice(colon + 1);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
