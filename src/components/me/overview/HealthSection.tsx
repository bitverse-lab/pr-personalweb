import Link from "next/link";
import { FiHeart } from "react-icons/fi";
import EmptyState from "@/components/shared/EmptyState";
import { chart } from "@/lib/chart-theme";
import OverviewCard from "./OverviewCard";

export interface HealthSummary {
  caloriesToday: number;
  calorieTarget: number | null;
  waterMl: number;
  waterTarget: number | null;
  latestWeightKg: number | null;
  sevenDayAverageKg: number | null;
  weekWorkouts: number;
  weekWorkoutTarget: number | null;
  activeWorkout: { id: string; name: string } | null;
}

function Bar({ value, target, color }: { value: number; target: number | null; color: string }) {
  const pct = target ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="progress" style={{ height: 6 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export default function HealthSection({ summary }: { summary?: HealthSummary }) {
  const empty =
    !summary ||
    (summary.caloriesToday === 0 && summary.waterMl === 0 && summary.latestWeightKg === null && summary.weekWorkouts === 0 && !summary.activeWorkout);

  return (
    <OverviewCard tone="orange" title="Kesehatan" icon={FiHeart} href="/me/health">
      {empty || !summary ? (
        <EmptyState
          icon={FiHeart}
          title="Belum ada catatan hari ini"
          description="Catat makanan, berat, atau latihan untuk melihat ringkasan kesehatan hari ini."
          actionLabel="Buka Kesehatan"
          actionHref="/me/health"
        />
      ) : (
        <>
          {summary.activeWorkout && (
            <Link href={`/me/health/workouts/${summary.activeWorkout.id}`} className="alert alert-warning py-2 small d-block text-decoration-none">
              <strong>{summary.activeWorkout.name}</strong> sedang berjalan — lanjutkan
            </Link>
          )}
          <div className="mb-3">
            <div className="d-flex justify-content-between small">
              <span>Kalori</span>
              <span className="text-muted">
                {summary.caloriesToday}
                {summary.calorieTarget ? ` / ${summary.calorieTarget}` : ""} kkal
              </span>
            </div>
            <Bar value={summary.caloriesToday} target={summary.calorieTarget} color="var(--app-primary)" />
          </div>
          <div className="mb-3">
            <div className="d-flex justify-content-between small">
              <span>Air</span>
              <span className="text-muted">
                {summary.waterMl}
                {summary.waterTarget ? ` / ${summary.waterTarget}` : ""} ml
              </span>
            </div>
            <Bar value={summary.waterMl} target={summary.waterTarget} color={chart.series1} />
          </div>
          <ul className="list-unstyled mb-0">
            <li className="d-flex justify-content-between border-top py-2">
              <span>Berat badan</span>
              <span className="text-muted small">
                {summary.latestWeightKg !== null ? `${summary.latestWeightKg} kg` : "—"}
                {summary.sevenDayAverageKg !== null && ` · rata-rata 7 hari ${summary.sevenDayAverageKg} kg`}
              </span>
            </li>
            <li className="d-flex justify-content-between border-top py-2">
              <span>Latihan minggu ini</span>
              <span className="text-muted small">
                {summary.weekWorkouts}
                {summary.weekWorkoutTarget ? ` / ${summary.weekWorkoutTarget}` : ""}
              </span>
            </li>
          </ul>
        </>
      )}
    </OverviewCard>
  );
}
