import Link from "next/link";
import { FiArrowRight, FiTarget } from "react-icons/fi";
import TodayRings from "@/components/me/health/TodayRings";
import QuickLog from "@/components/me/health/QuickLog";
import WeeklyBarChart from "@/components/me/health/WeeklyBarChart";
import CalorieHistoryChart from "@/components/me/health/nutrition/CalorieHistoryChart";
import WeightChart from "@/components/me/health/weight/WeightChart";
import { getHealthDashboard } from "@/features/health/dashboard-actions";
import { weightTrend } from "@/features/health/calc";
import { fmtDate, fmtDelta } from "@/features/health/format";

const n = (v: number) => Math.round(v).toLocaleString("en-US");

function TrendCard({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <div className="col-lg-4">
      <div className="card rounded shadow-sm h-100">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h3 className="health-card-h">{title}</h3>
            <Link href={href} className="small d-inline-flex align-items-center gap-1">
              Details <FiArrowRight aria-hidden />
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="health-empty">{children}</p>;

export default async function HealthPage() {
  const d = await getHealthDashboard();
  const { day, weight, workouts, weekly, today } = d;
  const t = day.targets;
  const trend = weightTrend(weight.chart, weight.target?.weightKg ?? null, today);
  const remaining = t.calories !== null ? t.calories - day.totals.calories : null;

  return (
    <>
      {!d.hasGoals && (
        <div className="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span>Set your goals to see targets and progress rings on this page.</span>
          <Link href="/me/health/goals" className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1">
            <FiTarget /> Set goals
          </Link>
        </div>
      )}
      {workouts.active && (
        <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span>
            <strong>{workouts.active.name}</strong> is in progress.
          </span>
          <Link href={`/me/health/workouts/${workouts.active.id}`} className="btn btn-sm btn-warning d-inline-flex align-items-center gap-1">
            Resume <FiArrowRight />
          </Link>
        </div>
      )}

      <section className="card rounded shadow-sm mb-4" aria-labelledby="today-h">
        <div className="card-body">
          <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2 mb-3">
            <h2 id="today-h" className="health-today-h">Today</h2>
            <span className="text-muted small">{fmtDate(today, { weekday: "long", month: "long", day: "numeric" })}</span>
          </div>
          <TodayRings
            rings={[
              {
                label: "Calories",
                value: `${n(day.totals.calories)} kcal`,
                of: remaining === null ? "no target set" : remaining >= 0 ? `${n(remaining)} left of ${n(t.calories!)}` : `${n(-remaining)} over ${n(t.calories!)}`,
                progress: t.calories ? day.totals.calories / t.calories : null,
                overIsBad: true,
              },
              {
                label: "Protein",
                value: `${n(day.totals.protein)} g`,
                of: t.protein ? `of ${n(t.protein)} g` : "no target set",
                progress: t.protein ? day.totals.protein / t.protein : null,
              },
              {
                label: "Water",
                value: `${n(day.waterMl)} ml`,
                of: t.waterMl ? `of ${n(t.waterMl)} ml` : "no target set",
                progress: t.waterMl ? day.waterMl / t.waterMl : null,
              },
              {
                label: "Workouts",
                value: `${workouts.week.count} this week`,
                of: workouts.week.target ? `of ${workouts.week.target} · ${workouts.streak}-day streak` : `${workouts.streak}-day streak`,
                progress: workouts.week.target ? workouts.week.count / workouts.week.target : null,
              },
            ]}
          />
          <QuickLog today={today} lastWeight={weight.latest?.weightKg ?? null} activeWorkoutId={workouts.active?.id ?? null} />
        </div>
      </section>

      <h2 className="health-section-h">Trends</h2>
      <div className="row g-3">
        <TrendCard title="Weight" href="/me/health/weight">
          {trend ? (
            <>
              <p className="health-trend-line">
                <strong>{trend.trendKg} kg</strong> trend
                {trend.ratePerWeek !== null && <span> · {fmtDelta(trend.ratePerWeek)} / week</span>}
              </p>
              <WeightChart data={weight.chart} targetKg={weight.target?.weightKg ?? null} height={190} compact />
            </>
          ) : (
            <Empty>Log your weight to see the trend.</Empty>
          )}
        </TrendCard>
        <TrendCard title="Calories · 14 days" href="/me/health/nutrition">
          {day.history.some((h) => h.calories > 0) ? (
            <CalorieHistoryChart data={day.history} target={t.calories} />
          ) : (
            <Empty>Log a meal to see your daily calories.</Empty>
          )}
        </TrendCard>
        <TrendCard title="Workouts per week" href="/me/health/workouts">
          {weekly.some((w) => w.count > 0) ? (
            <WeeklyBarChart data={weekly} dataKey="count" label="Workouts" unit="workouts" target={workouts.week.target} />
          ) : (
            <Empty>Finish a workout to see your weekly rhythm.</Empty>
          )}
        </TrendCard>
      </div>
    </>
  );
}
