"use client";

import { useId } from "react";
import { describeRule, formatRule, nthOfMonth, parseRule, WEEKDAYS, type Freq, type Rule, type Weekday } from "@/features/calendar/recurrence";
import { dayKey } from "@/features/calendar/format";

/** What the picker holds. Presets are kept as names, not rules, so they follow a changed start date. */
export interface RepeatState {
  preset: "none" | "daily" | "weekly" | "monthly" | "yearly" | "weekdays" | "custom";
  custom: Rule;
  monthBy: "day" | "nth";
  ends: "never" | "until" | "count";
}

const WORKWEEK: Weekday[] = ["MO", "TU", "WE", "TH", "FR"];
const UNIT: Record<Freq, string> = { DAILY: "day", WEEKLY: "week", MONTHLY: "month", YEARLY: "year" };

function nthRule(start: Date): Rule["byNth"] {
  // A fifth week does not happen every month, so the fifth Tuesday repeats as "the last Tuesday".
  const { n, day } = nthOfMonth(start);
  return { n: n > 4 ? -1 : n, day };
}

function presetRule(preset: RepeatState["preset"], start: Date): Rule | null {
  const day = WEEKDAYS[start.getDay()];
  switch (preset) {
    case "daily":
      return { freq: "DAILY", interval: 1, byDay: [] };
    case "weekly":
      return { freq: "WEEKLY", interval: 1, byDay: [day] };
    case "monthly":
      return { freq: "MONTHLY", interval: 1, byDay: [], byNth: nthRule(start) };
    case "yearly":
      return { freq: "YEARLY", interval: 1, byDay: [] };
    case "weekdays":
      return { freq: "WEEKLY", interval: 1, byDay: WORKWEEK };
    default:
      return null;
  }
}

/** Reads a stored rule back into the picker, as a preset when it is one. */
export function initialRepeat(text: string | null | undefined, start: Date): RepeatState {
  const rule = parseRule(text);
  const base: RepeatState = { preset: "none", custom: { freq: "WEEKLY", interval: 1, byDay: [WEEKDAYS[start.getDay()]] }, monthBy: "day", ends: "never" };
  if (!rule) return base;
  const stored = formatRule(rule);
  for (const preset of ["daily", "weekly", "monthly", "yearly", "weekdays"] as const) {
    const r = presetRule(preset, start);
    if (r && formatRule(r) === stored) return { ...base, preset };
  }
  return { preset: "custom", custom: rule, monthBy: rule.byNth ? "nth" : "day", ends: rule.count ? "count" : rule.until ? "until" : "never" };
}

/** The RRULE to store, or null for "Does not repeat". */
export function repeatRule(state: RepeatState, start: Date): string | null {
  if (state.preset !== "custom") {
    const r = presetRule(state.preset, start);
    return r ? formatRule(r) : null;
  }
  const c = state.custom;
  const rule: Rule = { freq: c.freq, interval: Math.max(1, Math.min(999, Math.round(c.interval) || 1)), byDay: c.freq === "WEEKLY" ? c.byDay : [] };
  if (c.freq === "MONTHLY" && state.monthBy === "nth") rule.byNth = nthRule(start);
  if (state.ends === "count") rule.count = Math.max(1, Math.min(999, Math.round(c.count ?? 10) || 1));
  if (state.ends === "until" && c.until) rule.until = c.until < dayKey(start) ? dayKey(start) : c.until;
  return formatRule(rule);
}

export default function RepeatPicker({ value, start, onChange }: { value: RepeatState; start: Date; onChange: (next: RepeatState) => void }) {
  const id = useId();
  const valid = !Number.isNaN(start.getTime());
  const label = (preset: RepeatState["preset"]) => {
    const r = valid ? presetRule(preset, start) : null;
    return r ? describeRule(r, start) : preset;
  };
  const c = value.custom;
  const setCustom = (patch: Partial<Rule>) => onChange({ ...value, custom: { ...c, ...patch } });
  const toggleDay = (d: Weekday) => {
    const days = c.byDay.includes(d) ? c.byDay.filter((x) => x !== d) : [...c.byDay, d];
    // A weekly rule needs at least one day; emptying it falls back to the start's own day.
    setCustom({ byDay: days.length ? days : [WEEKDAYS[start.getDay()]] });
  };
  const summary = value.preset === "custom" && valid ? parseRule(repeatRule(value, start)) : null;

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={`${id}-repeat`}>Ulangi</label>
      <select
        id={`${id}-repeat`}
        className="form-select"
        value={value.preset}
        onChange={(e) => onChange({ ...value, preset: e.target.value as RepeatState["preset"] })}
      >
        <option value="none">Tidak berulang</option>
        <option value="daily">{label("daily")}</option>
        <option value="weekly">{label("weekly")}</option>
        <option value="monthly">{label("monthly")}</option>
        <option value="yearly">{label("yearly")}</option>
        <option value="weekdays">{label("weekdays")}</option>
        <option value="custom">Custom…</option>
      </select>

      {value.preset === "custom" && (
        <fieldset className="cal-repeat">
          <legend className="visually-hidden">Pengulangan khusus</legend>
          <div className="cal-repeat-row">
            <label htmlFor={`${id}-every`}>Ulangi setiap</label>
            <input
              id={`${id}-every`}
              type="number"
              min={1}
              max={999}
              className="form-control form-control-sm"
              value={c.interval}
              onChange={(e) => setCustom({ interval: Number(e.target.value) })}
            />
            <select
              className="form-select form-select-sm"
              aria-label="Satuan pengulangan"
              value={c.freq}
              onChange={(e) => setCustom({ freq: e.target.value as Freq, byDay: c.byDay.length ? c.byDay : [WEEKDAYS[start.getDay()]] })}
            >
              {(Object.keys(UNIT) as Freq[]).map((f) => (
                <option key={f} value={f}>
                  {UNIT[f]}
                  {c.interval > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>

          {c.freq === "WEEKLY" && (
            <div className="cal-repeat-days" role="group" aria-label="Ulangi pada">
              {WEEKDAYS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  className={c.byDay.includes(d) ? "is-on" : ""}
                  aria-pressed={c.byDay.includes(d)}
                  aria-label={["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][i]}
                  onClick={() => toggleDay(d)}
                >
                  {"SMTWTFS"[i]}
                </button>
              ))}
            </div>
          )}

          {c.freq === "MONTHLY" && valid && (
            <select
              className="form-select form-select-sm mb-2"
              aria-label="Bulanan pada"
              value={value.monthBy}
              onChange={(e) => onChange({ ...value, monthBy: e.target.value as RepeatState["monthBy"] })}
            >
              <option value="day">Bulanan pada tanggal {start.getDate()}</option>
              <option value="nth">{describeRule({ freq: "MONTHLY", interval: 1, byDay: [], byNth: nthRule(start) }, start)}</option>
            </select>
          )}

          <div className="cal-repeat-ends" role="radiogroup" aria-label="Berakhir">
            <span className="cal-repeat-label">Berakhir</span>
            <label>
              <input type="radio" name={`${id}-ends`} checked={value.ends === "never"} onChange={() => onChange({ ...value, ends: "never" })} /> Tidak pernah
            </label>
            <label>
              <input type="radio" name={`${id}-ends`} checked={value.ends === "until"} onChange={() => onChange({ ...value, ends: "until" })} /> Pada
              <input
                type="date"
                className="form-control form-control-sm"
                aria-label="Tanggal selesai"
                value={c.until ?? ""}
                min={valid ? dayKey(start) : undefined}
                disabled={value.ends !== "until"}
                onChange={(e) => setCustom({ until: e.target.value || undefined })}
              />
            </label>
            <label>
              <input type="radio" name={`${id}-ends`} checked={value.ends === "count"} onChange={() => onChange({ ...value, ends: "count" })} /> Setelah
              <input
                type="number"
                min={1}
                max={999}
                className="form-control form-control-sm"
                aria-label="Jumlah kejadian"
                value={c.count ?? 10}
                disabled={value.ends !== "count"}
                onChange={(e) => setCustom({ count: Number(e.target.value) })}
              />
              kali
            </label>
          </div>
          {summary && <p className="cal-repeat-summary">{describeRule(summary, start)}</p>}
        </fieldset>
      )}
    </div>
  );
}
