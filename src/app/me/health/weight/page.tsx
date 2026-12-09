import Link from "next/link";
import { FiTrendingUp } from "react-icons/fi";
import EmptyState from "@/components/shared/EmptyState";
import { fmtDate } from "@/features/health/format";
import WeightLogForm from "@/components/me/health/weight/WeightLogForm";
import WeightChart from "@/components/me/health/weight/WeightChart";
import WeightEntryList from "@/components/me/health/weight/WeightEntryList";
import AveragesTable from "@/components/me/health/weight/AveragesTable";
import { getWeightOverview } from "@/features/health/weight-actions";
import { fmtDelta } from "@/features/health/format";
import { weightTrend } from "@/features/health/calc";
import { todayInUserTz } from "@/lib/timezone";

const RANGES = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "1y", label: "1 year" },
  { value: "all", label: "All" },
];

export default async function WeightPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const active = RANGES.some((r) => r.value === range) ? (range as string) : "90d";
  const [overview, today] = await Promise.all([getWeightOverview(active), todayInUserTz()]);
  const { latest, chart, weekly, monthly, entries, bmi, target } = overview;
  // Every range covers at least the last four weeks, which is all the projection reads.
  const trend = weightTrend(chart, target?.weightKg ?? null, today);
  const projection = !target
    ? "Set a target weight in Goals to see when you'll get there."
    : trend?.etaDate
      ? `At this rate you reach ${target.weightKg} kg around ${fmtDate(trend.etaDate, { month: "short", day: "numeric", year: "numeric" })}.`
      : trend?.ratePerWeek == null
        ? "Log a week of weigh-ins to see a projection."
        : `Not heading toward ${target.weightKg} kg yet.`;

  return (
    <>
      <section className="card rounded shadow-sm mb-4" aria-label="Weight summary">
        <div className="card-body">
          <div className="weight-hero">
            <div className="weight-hero-main">
              <span className="weight-hero-label">Trend weight</span>
              <span className="weight-hero-n">{trend ? `${trend.trendKg} kg` : "—"}</span>
              <span className="weight-hero-rate">
                {trend?.ratePerWeek != null ? `${fmtDelta(trend.ratePerWeek)} per week over the last 4 weeks` : "7-day average of your weigh-ins"}
              </span>
              <p className="weight-hero-proj">{projection}</p>
            </div>
            <dl className="weight-hero-facts">
              <div>
                <dt>Last weigh-in</dt>
                <dd>{latest ? `${latest.weightKg} kg · ${fmtDate(latest.date, { weekday: "short", month: "short", day: "numeric" })}` : "—"}</dd>
              </div>
              <div>
                <dt>This week vs last</dt>
                <dd>{fmtDelta(overview.weekDelta)}</dd>
              </div>
              <div>
                <dt>Goal</dt>
                <dd>{target ? `${target.progress ?? 0}% of the way to ${target.weightKg} kg` : <Link href="/me/health/goals">Set a target</Link>}</dd>
              </div>
              <div>
                <dt>BMI</dt>
                <dd>{bmi ? `${bmi.value} · ${bmi.category}` : <Link href="/me/health/goals">Add your height</Link>}</dd>
              </div>
            </dl>
          </div>
          <div className="weight-hero-log">
            <WeightLogForm today={today} lastWeight={latest?.weightKg ?? null} />
          </div>
        </div>
      </section>

      {entries.length === 0 && chart.length === 0 ? (
        <div className="card rounded shadow-sm">
          <div className="card-body">
            <EmptyState
              icon={FiTrendingUp}
              title="No weight entries yet"
              description="Log your first weight above. Weekly and monthly averages appear automatically."
            />
          </div>
        </div>
      ) : (
        <>
          <div className="card rounded shadow-sm mb-4">
            <div className="card-body">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <h3 className="health-card-h">Trend</h3>
                <div className="btn-group btn-group-sm" role="group" aria-label="Range">
                  {RANGES.map((r) => (
                    <Link
                      key={r.value}
                      href={`/me/health/weight?range=${r.value}`}
                      className={`btn ${active === r.value ? "btn-primary" : "btn-outline-primary"}`}
                      aria-current={active === r.value ? "true" : undefined}
                    >
                      {r.label}
                    </Link>
                  ))}
                </div>
              </div>
              {chart.length === 0 ? (
                <p className="text-muted small mb-0">No entries in this range.</p>
              ) : (
                <WeightChart data={chart} targetKg={target?.weightKg ?? null} />
              )}
            </div>
          </div>

          <div className="row g-4 mb-4">
            <div className="col-lg-6">
              <AveragesTable title="Weekly averages" rows={weekly} limit={8} />
            </div>
            <div className="col-lg-6">
              <AveragesTable title="Monthly averages" rows={monthly} limit={12} />
            </div>
          </div>

          <div className="card rounded shadow-sm">
            <div className="card-body">
              <h6 className="mb-3">Entries</h6>
              {entries.length === 0 ? <p className="text-muted small mb-0">No entries in this range.</p> : <WeightEntryList entries={entries} />}
            </div>
          </div>
        </>
      )}
    </>
  );
}
