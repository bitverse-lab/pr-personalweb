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
  { value: "30d", label: "30 hari" },
  { value: "90d", label: "90 hari" },
  { value: "1y", label: "1 tahun" },
  { value: "all", label: "Semua" },
];

export default async function WeightPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const active = RANGES.some((r) => r.value === range) ? (range as string) : "90d";
  const [overview, today] = await Promise.all([getWeightOverview(active), todayInUserTz()]);
  const { latest, chart, weekly, monthly, entries, bmi, target } = overview;
  // Every range covers at least the last four weeks, which is all the projection reads.
  const trend = weightTrend(chart, target?.weightKg ?? null, today);
  const projection = !target
    ? "Atur berat target di Target untuk melihat kapan kamu sampai."
    : trend?.etaDate
      ? `Dengan laju ini kamu mencapai ${target.weightKg} kg sekitar ${fmtDate(trend.etaDate, { month: "short", day: "numeric", year: "numeric" })}.`
      : trend?.ratePerWeek == null
        ? "Catat penimbangan selama seminggu untuk melihat proyeksi."
        : `Belum mengarah ke ${target.weightKg} kg.`;

  return (
    <>
      <section className="card rounded shadow-sm mb-4" aria-label="Ringkasan berat badan">
        <div className="card-body">
          <div className="weight-hero">
            <div className="weight-hero-main">
              <span className="weight-hero-label">Berat tren</span>
              <span className="weight-hero-n">{trend ? `${trend.trendKg} kg` : "—"}</span>
              <span className="weight-hero-rate">
                {trend?.ratePerWeek != null ? `${fmtDelta(trend.ratePerWeek)} per minggu dalam 4 minggu terakhir` : "rata-rata 7 hari dari penimbanganmu"}
              </span>
              <p className="weight-hero-proj">{projection}</p>
            </div>
            <dl className="weight-hero-facts">
              <div>
                <dt>Penimbangan terakhir</dt>
                <dd>{latest ? `${latest.weightKg} kg · ${fmtDate(latest.date, { weekday: "short", month: "short", day: "numeric" })}` : "—"}</dd>
              </div>
              <div>
                <dt>Minggu ini vs lalu</dt>
                <dd>{fmtDelta(overview.weekDelta)}</dd>
              </div>
              <div>
                <dt>Target</dt>
                <dd>{target ? `${target.progress ?? 0}% menuju ${target.weightKg} kg` : <Link href="/me/health/goals">Atur target</Link>}</dd>
              </div>
              <div>
                <dt>BMI</dt>
                <dd>{bmi ? `${bmi.value} · ${bmi.category}` : <Link href="/me/health/goals">Tambahkan tinggi badan</Link>}</dd>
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
              title="Belum ada catatan berat"
              description="Catat berat pertamamu di atas. Rata-rata mingguan dan bulanan muncul otomatis."
            />
          </div>
        </div>
      ) : (
        <>
          <div className="card rounded shadow-sm mb-4">
            <div className="card-header flex-wrap gap-2">
              <h3 className="card-title health-card-h">Tren</h3>
              <div className="btn-group btn-group-sm" role="group" aria-label="Rentang">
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
            <div className="card-body">
              {chart.length === 0 ? (
                <p className="text-muted small mb-0">Tidak ada catatan di rentang ini.</p>
              ) : (
                <WeightChart data={chart} targetKg={target?.weightKg ?? null} />
              )}
            </div>
          </div>

          <div className="row g-4 mb-4">
            <div className="col-lg-6">
              <AveragesTable title="Rata-rata mingguan" rows={weekly} limit={8} />
            </div>
            <div className="col-lg-6">
              <AveragesTable title="Rata-rata bulanan" rows={monthly} limit={12} />
            </div>
          </div>

          <div className="card rounded shadow-sm">
            <div className="card-header">
              <h6 className="card-title">Catatan</h6>
            </div>
            <div className="card-body">
              {entries.length === 0 ? <p className="text-muted small mb-0">Tidak ada catatan di rentang ini.</p> : <WeightEntryList entries={entries} />}
            </div>
          </div>
        </>
      )}
    </>
  );
}
