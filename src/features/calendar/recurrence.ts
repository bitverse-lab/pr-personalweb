// Repeating events: the subset of iCalendar RRULE that Google Calendar's repeat menu offers, read in
// the browser's local time. Expanding on the client (not the server) keeps "every Tuesday 06:00"
// on Tuesday in Jakarta even though that instant is Monday in UTC. Pure, so it is safe anywhere.

import { dayKey } from "./format";

export type Freq = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface Rule {
  freq: Freq;
  interval: number;
  /** WEEKLY: the days of the week. Empty means the start's own day. */
  byDay: Weekday[];
  /** MONTHLY by weekday: "the second Tuesday" is { n: 2, day: "TU" }, "the last Friday" n = -1. */
  byNth?: { n: number; day: Weekday };
  count?: number;
  /** Last day that may hold an occurrence, YYYY-MM-DD, inclusive. */
  until?: string;
}

export function parseRule(text: string | null | undefined): Rule | null {
  if (!text) return null;
  const parts = new Map(
    text
      .replace(/^RRULE:/i, "")
      .split(";")
      .map((p) => p.split("=") as [string, string])
      .filter(([k, v]) => k && v)
      .map(([k, v]) => [k.toUpperCase(), v.toUpperCase()])
  );
  const freq = parts.get("FREQ");
  if (freq !== "DAILY" && freq !== "WEEKLY" && freq !== "MONTHLY" && freq !== "YEARLY") return null;
  const interval = Number(parts.get("INTERVAL") ?? 1);
  if (!Number.isInteger(interval) || interval < 1 || interval > 999) return null;
  const rule: Rule = { freq, interval, byDay: [] };

  const byDay = parts.get("BYDAY");
  if (byDay) {
    for (const item of byDay.split(",")) {
      const m = /^([+-]?\d)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(item);
      if (!m) return null;
      const day = m[2] as Weekday;
      if (m[1]) {
        const n = Number(m[1]);
        if (freq !== "MONTHLY" || n === 0 || n < -1 || n > 4 || rule.byNth) return null;
        rule.byNth = { n, day };
      } else if (freq === "WEEKLY") {
        if (!rule.byDay.includes(day)) rule.byDay.push(day);
      } else return null;
    }
  }
  const count = parts.get("COUNT");
  if (count) {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 999) return null;
    rule.count = n;
  }
  const until = parts.get("UNTIL");
  if (until) {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(until);
    if (!m) return null;
    rule.until = `${m[1]}-${m[2]}-${m[3]}`;
  }
  if (rule.count && rule.until) return null;
  return rule;
}

export function formatRule(rule: Rule): string {
  const parts = [`FREQ=${rule.freq}`];
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.freq === "WEEKLY" && rule.byDay.length) parts.push(`BYDAY=${sortDays(rule.byDay).join(",")}`);
  if (rule.freq === "MONTHLY" && rule.byNth) parts.push(`BYDAY=${rule.byNth.n}${rule.byNth.day}`);
  if (rule.count) parts.push(`COUNT=${rule.count}`);
  if (rule.until) parts.push(`UNTIL=${rule.until.replace(/-/g, "")}`);
  return parts.join(";");
}

const sortDays = (days: Weekday[]) => [...days].sort((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b));
const DAY_NAME = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NTH = { 1: "pertama", 2: "kedua", 3: "ketiga", 4: "keempat", [-1]: "terakhir" } as Record<number, string>;
const WORKWEEK = ["MO", "TU", "WE", "TH", "FR"];

/** Which "the nth weekday" the date is: 2 for the second Tuesday, -1 when it is also the last one. */
export function nthOfMonth(date: Date): { n: number; day: Weekday; last: boolean } {
  const n = Math.ceil(date.getDate() / 7);
  const last = date.getDate() + 7 > new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return { n, day: WEEKDAYS[date.getDay()], last };
}

/** "Weekly on Tuesday", "Every 2 weeks on Mon, Wed, until Jan 5, 2027", as Google Calendar words it. */
export function describeRule(rule: Rule, start: Date): string {
  const every = (unit: string) => (rule.interval > 1 ? `Setiap ${rule.interval} ${unit}` : null);
  let text: string;
  if (rule.freq === "DAILY") text = every("hari") ?? "Harian";
  else if (rule.freq === "WEEKLY") {
    const days = sortDays(rule.byDay.length ? rule.byDay : [WEEKDAYS[start.getDay()]]);
    if (rule.interval === 1 && days.join() === WORKWEEK.join()) text = "Setiap hari kerja (Senin sampai Jumat)";
    else {
      const names = days.map((d) => DAY_NAME[WEEKDAYS.indexOf(d)]);
      const list = names.length === 1 ? names[0] : names.map((n) => n.slice(0, 3)).join(", ");
      text = `${every("minggu") ?? "Mingguan"} pada ${list}`;
    }
  } else if (rule.freq === "MONTHLY") {
    const on = rule.byNth ? `${DAY_NAME[WEEKDAYS.indexOf(rule.byNth.day)]} ${NTH[rule.byNth.n]}` : `tanggal ${start.getDate()}`;
    text = `${every("bulan") ?? "Bulanan"} pada ${on}`;
  } else {
    text = `${every("tahun") ?? "Tahunan"} pada ${start.toLocaleDateString("id-ID", { month: "long", day: "numeric" })}`;
  }
  if (rule.count) text += rule.count === 1 ? ", sekali" : `, ${rule.count} kali`;
  if (rule.until) {
    const until = new Date(`${rule.until}T00:00:00`);
    text += `, sampai ${until.toLocaleDateString("id-ID", { month: "short", day: "numeric", year: "numeric" })}`;
  }
  return text;
}

const at = (y: number, m: number, d: number, like: Date) =>
  new Date(y, m, d, like.getHours(), like.getMinutes(), like.getSeconds(), like.getMilliseconds());

// Enough for a daily event over 27 years; anything longer simply stops drawing.
const MAX_STEPS = 10_000;

/**
 * Starts of the occurrences whose time [start, start + duration) overlaps [from, to), in order.
 * COUNT counts every occurrence from the first, deleted ones (exdates) included, as RFC 5545 does.
 */
export function occurrences(start: Date, durationMs: number, rule: Rule, from: Date, to: Date, exdates: ReadonlySet<string> = new Set()): Date[] {
  const out: Date[] = [];
  let seen = 0;
  let steps = 0;
  // Returns false once nothing later can match.
  const take = (cand: Date): boolean => {
    if (cand < start) return true;
    if (rule.until && dayKey(cand) > rule.until) return false;
    if (cand >= to) return false;
    seen++;
    if (rule.count && seen > rule.count) return false;
    if (cand.getTime() + durationMs > from.getTime() && !exdates.has(cand.toISOString())) out.push(cand);
    return true;
  };

  const y0 = start.getFullYear();
  const m0 = start.getMonth();
  for (let k = 0; steps < MAX_STEPS; k += rule.interval, steps++) {
    if (rule.freq === "DAILY") {
      if (!take(at(y0, m0, start.getDate() + k, start))) break;
    } else if (rule.freq === "WEEKLY") {
      const days = rule.byDay.length ? rule.byDay.map((d) => WEEKDAYS.indexOf(d)).sort((a, b) => a - b) : [start.getDay()];
      const sunday = start.getDate() - start.getDay() + k * 7;
      if (!days.every((d) => take(at(y0, m0, sunday + d, start)))) break;
    } else if (rule.freq === "MONTHLY") {
      const first = new Date(y0, m0 + k, 1);
      const [y, m] = [first.getFullYear(), first.getMonth()];
      const daysIn = new Date(y, m + 1, 0).getDate();
      let day: number;
      if (rule.byNth) {
        const wd = WEEKDAYS.indexOf(rule.byNth.day);
        if (rule.byNth.n > 0) day = 1 + ((wd - first.getDay() + 7) % 7) + (rule.byNth.n - 1) * 7;
        else day = daysIn - ((new Date(y, m, daysIn).getDay() - wd + 7) % 7);
      } else day = start.getDate();
      // A month without that day (the 31st, a fifth week) has no occurrence, as in RFC 5545.
      if (day <= daysIn && !take(at(y, m, day, start))) break;
    } else {
      const y = y0 + k;
      const fits = start.getDate() <= new Date(y, m0 + 1, 0).getDate();
      if (fits && !take(at(y, m0, start.getDate(), start))) break;
    }
  }
  return out;
}

interface SeriesLike {
  id: string;
  start: string;
  end: string;
  recurrence?: string | null;
  exdates?: string[];
}

/**
 * Replaces each repeating event with its occurrences overlapping [from, to). An occurrence keeps the
 * event's fields, gets its own times and a unique id, and carries `seriesId` and `occurrence` so an
 * action can reach the stored row. One-off events, and rules that do not parse, pass through.
 */
export function expandSeries<T extends SeriesLike>(events: T[], from: Date, to: Date): (T & { seriesId?: string; occurrence?: string })[] {
  return events.flatMap((e) => {
    const rule = parseRule(e.recurrence);
    if (!rule) return [e];
    const start = new Date(e.start);
    const duration = new Date(e.end).getTime() - start.getTime();
    return occurrences(start, duration, rule, from, to, new Set(e.exdates ?? [])).map((s) => {
      const iso = s.toISOString();
      return { ...e, id: `${e.id}@${iso}`, start: iso, end: new Date(s.getTime() + duration).toISOString(), seriesId: e.id, occurrence: iso };
    });
  });
}
