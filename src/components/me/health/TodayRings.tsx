export interface RingDatum {
  label: string;
  /** What has been done, already formatted ("1,240"). */
  value: string;
  /** "of 2,000 kcal", or a hint when there is no target. */
  of: string;
  /** 0..1+ of the target; null when no target is set. */
  progress: number | null;
  /** Going over is a warning (calories), not a win. */
  overIsBad?: boolean;
}

const R = 34;
const C = 2 * Math.PI * R;

/**
 * Apple Fitness-style rings for today, side by side: the whole day readable in one glance.
 * No ring without a target — an empty track says "set a goal" more honestly than a fake 0%.
 */
export default function TodayRings({ rings }: { rings: RingDatum[] }) {
  return (
    <ul className="today-rings">
      {rings.map((r) => {
        const pct = r.progress === null ? 0 : Math.max(0, r.progress);
        const tone = r.progress === null ? " is-unset" : pct > 1 && r.overIsBad ? " is-over" : pct >= 1 ? " is-done" : "";
        return (
          <li key={r.label} className="today-ring">
            <svg
              className={`health-ring${tone}`}
              viewBox="0 0 80 80"
              width="80"
              height="80"
              role="img"
              aria-label={r.progress === null ? `${r.label}: target belum diatur` : `${r.label}: ${Math.round(pct * 100)}% dari target`}
              style={{ ["--ring-c" as string]: C }}
            >
              <circle cx="40" cy="40" r={R} className="health-ring-track" />
              {r.progress !== null && (
                <circle cx="40" cy="40" r={R} className="health-ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, pct))} />
              )}
            </svg>
            <span className="today-ring-pct" aria-hidden>
              {r.progress === null ? "–" : `${Math.round(pct * 100)}%`}
            </span>
            <span className="today-ring-label">{r.label}</span>
            <span className="today-ring-value">{r.value}</span>
            <span className="today-ring-of">{r.of}</span>
          </li>
        );
      })}
    </ul>
  );
}
