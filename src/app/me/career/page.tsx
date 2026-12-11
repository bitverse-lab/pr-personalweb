import Link from "next/link";
import { Suspense } from "react";
import { FiArrowRight, FiBriefcase, FiCalendar, FiCheckCircle, FiClock, FiColumns, FiList, FiMessageCircle } from "react-icons/fi";
import MePageHeader from "@/components/me/MePageHeader";
import StatCard from "@/components/me/StatCard";
import EmptyState from "@/components/shared/EmptyState";
import NewApplicationButton from "@/components/me/career/NewApplicationButton";
import PipelineBoard from "@/components/me/career/pipeline/PipelineBoard";
import CareerPanelProvider from "@/components/me/career/ApplicationPanel";
import ApplicationTable from "@/components/me/career/ApplicationTable";
import TaskSearch from "@/components/me/tasks/TaskSearch";
import { getApplications, getCompanyNames, getInterviews } from "@/features/career/actions";
import { ALL_STATUSES, CLOSED_STATUSES, INTERVIEW_KIND_LABEL, STATUS_ACCENT, STATUS_META } from "@/features/career/status";
import type { ApplicationStatus } from "@/db/schema/career";
import { followUpDue, responseRate, untilLabel } from "@/features/career/insights";
import type { ApplicationDto } from "@/features/career/types";

const VIEWS = [
  { value: "board", label: "Papan", Icon: FiColumns },
  { value: "table", label: "Tabel", Icon: FiList },
] as const;
type View = (typeof VIEWS)[number]["value"];

function buildHref(p: { view: View; status?: ApplicationStatus; q?: string }) {
  const query = new URLSearchParams();
  if (p.view !== "board") query.set("view", p.view);
  if (p.status) query.set("status", p.status);
  if (p.q) query.set("q", p.q);
  const text = query.toString();
  return text ? `/me/career?${text}` : "/me/career";
}

export default async function CareerPage({ searchParams }: { searchParams: { view?: string; status?: string; q?: string } }) {
  const view: View = searchParams.view === "table" ? "table" : "board";
  // The stage filter belongs to the table; the board already splits by stage.
  const status = view === "table" && ALL_STATUSES.includes(searchParams.status as ApplicationStatus) ? (searchParams.status as ApplicationStatus) : undefined;
  const q = searchParams.q?.trim().slice(0, 100) || undefined;
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86400000);
  const [rows, companies, interviews] = await Promise.all([
    getApplications({}),
    getCompanyNames(),
    getInterviews({ start: now.toISOString(), end: in30Days.toISOString() }),
  ]);
  const applications = rows as ApplicationDto[];
  const needle = q?.toLowerCase();
  const shown = applications.filter(
    (a) => (!status || a.status === status) && (!needle || a.roleTitle.toLowerCase().includes(needle) || a.companyName.toLowerCase().includes(needle)),
  );
  const stageCount = (s: ApplicationStatus) => applications.filter((a) => a.status === s).length;

  const upcoming = interviews.filter((i) => i.status === "scheduled" && i.startAt >= now);
  const nextInterviews: Record<string, string> = {};
  for (const interview of upcoming) {
    if (!nextInterviews[interview.applicationId]) nextInterviews[interview.applicationId] = interview.startAt.toISOString();
  }

  const active = applications.filter((a) => !CLOSED_STATUSES.includes(a.status)).length;
  const offers = applications.filter((a) => a.status === "offer").length;
  const rate = responseRate(applications.map((a) => a.status));
  // Waiting too long with no interview booked: a follow-up is the next useful move.
  const nudges = applications
    .map((a) => ({ a, days: nextInterviews[a.id] ? null : followUpDue(a, now) }))
    .filter((x): x is { a: ApplicationDto; days: number } => x.days !== null)
    .sort((x, y) => y.days - x.days);

  return (
    <div className="container-fluid py-4 px-4">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
        <MePageHeader title="Karier" description="Lacak posisi yang kamu lamar, dari kontak pertama sampai tawaran." />
        <NewApplicationButton companies={companies} />
      </div>

      <div className="me-stat-grid mb-3">
        <StatCard icon={FiBriefcase} tone="yellow" label="Aktif" value={active} hint="belum ditolak atau mundur" />
        <StatCard
          icon={FiMessageCircle}
          tone="info"
          label="Dapat balasan"
          value={rate.percent === null ? "–" : `${rate.percent}%`}
          hint={rate.sent === 0 ? "belum ada yang dikirim" : `${rate.answered} dari ${rate.sent} terkirim`}
        />
        <StatCard
          icon={FiCalendar}
          tone="blue"
          label="Wawancara"
          value={upcoming.length}
          badge={upcoming.length ? { text: "terjadwal", tone: "primary" } : undefined}
          hint={upcoming[0] ? `berikutnya ${untilLabel(upcoming[0].startAt, now)}` : "tidak ada dalam 30 hari ke depan"}
        />
        <StatCard
          icon={FiCheckCircle}
          tone="green"
          label="Tawaran"
          value={offers}
          badge={offers ? { text: "baru", tone: "success" } : undefined}
          hint={offers ? "menunggu keputusanmu" : "belum ada"}
        />
      </div>

      {(upcoming.length > 0 || nudges.length > 0) && (
        <div className="row g-3 mb-3">
          {upcoming.length > 0 && (
            <div className={nudges.length > 0 ? "col-lg-6" : "col-12"}>
              <section className="card rounded shadow-sm h-100" aria-labelledby="upcoming-h">
                <div className="card-header">
                  <h2 id="upcoming-h" className="card-title career-h">
                    <FiCalendar aria-hidden /> Wawancara mendatang
                  </h2>
                </div>
                <div className="card-body">
                  <ul className="list-unstyled career-list mb-0">
                    {upcoming.slice(0, 5).map((i) => (
                      <li key={i.id}>
                        <Link href={`/me/career/applications/${i.applicationId}`}>
                          <span className="career-when">{untilLabel(i.startAt, now)}</span>
                          <span className="career-what">
                            <strong>{i.companyName}</strong> · {INTERVIEW_KIND_LABEL[i.kind]}
                            <span className="career-sub">
                              {i.roleTitle} · {i.startAt.toLocaleString("id-ID", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                            </span>
                          </span>
                          <FiArrowRight aria-hidden className="career-go" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          )}
          {nudges.length > 0 && (
            <div className={upcoming.length > 0 ? "col-lg-6" : "col-12"}>
              <section className="card rounded shadow-sm h-100" aria-labelledby="nudge-h">
                <div className="card-header">
                  <h2 id="nudge-h" className="card-title career-h">
                    <FiClock aria-hidden /> Perlu di-follow-up
                  </h2>
                </div>
                <div className="card-body">
                  <ul className="list-unstyled career-list mb-0">
                    {nudges.slice(0, 5).map(({ a, days }) => (
                      <li key={a.id}>
                        <Link href={`/me/career/applications/${a.id}`}>
                          <span className="career-when career-when--nudge">{days}d</span>
                          <span className="career-what">
                            <strong>{a.companyName}</strong> · {a.roleTitle}
                            <span className="career-sub">
                              {STATUS_META[a.status].label} selama {days} hari tanpa balasan
                            </span>
                          </span>
                          <FiArrowRight aria-hidden className="career-go" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="career-tip">Pesan dua baris ke rekruter setelah dua minggu tanpa kabar itu wajar dan sering membuat prosesnya bergerak.</p>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      <CareerPanelProvider applications={applications} nextInterviews={nextInterviews} companies={companies}>
        <div className="card rounded shadow-sm">
          <div className="card-body">
            <div className="task-head">
              <h2 className="task-head-title">{view === "board" ? "Pipeline" : "Lamaran"}</h2>
              <Suspense fallback={null}>
                <TaskSearch id="application-search" placeholder="Cari perusahaan atau posisi" label="Cari lamaran" />
              </Suspense>
              <div className="btn-group" role="group" aria-label="Tampilan">
                {VIEWS.map(({ value, label, Icon }) => (
                  <Link
                    key={value}
                    href={buildHref({ view: value, q })}
                    aria-current={view === value ? "true" : undefined}
                    className={`btn btn-sm d-inline-flex align-items-center gap-1 ${view === value ? "btn-primary" : "btn-outline-primary"}`}
                  >
                    <Icon aria-hidden /> {label}
                  </Link>
                ))}
              </div>
            </div>

            {view === "table" && applications.length > 0 && (
              // Stage filters as chips with counts: one click narrows to a stage, again clears it.
              <nav className="app-stage-chips" aria-label="Saring menurut tahap">
                {ALL_STATUSES.map((s) => (
                  <Link
                    key={s}
                    href={buildHref({ view, status: status === s ? undefined : s, q })}
                    aria-current={status === s ? "true" : undefined}
                    className={`app-stage-chip${status === s ? " is-on" : ""}${stageCount(s) ? "" : " is-empty"}`}
                    style={{ ["--accent" as string]: STATUS_ACCENT[s] }}
                  >
                    <span className="app-stage-dot" aria-hidden />
                    {STATUS_META[s].label}
                    <span className="app-stage-n">{stageCount(s)}</span>
                  </Link>
                ))}
              </nav>
            )}

            {/* An empty board still shows its columns, so + on a stage is the way in. */}
            {view === "table" && applications.length === 0 ? (
              <EmptyState icon={FiBriefcase} title="Belum ada lamaran" description="Tambahkan posisi pertama yang kamu minati dan ikuti di setiap tahap." />
            ) : shown.length === 0 && (q || status) ? (
              <EmptyState icon={FiBriefcase} title="Tidak ada lamaran yang cocok" description="Coba tahap atau kata kunci lain." />
            ) : view === "board" ? (
              <>
                <p className="career-board-hint">Seret kartu untuk mengubah tahapnya (di HP: tekan lama, lalu seret). Klik posisi untuk detail, atau + untuk menambah ke suatu tahap.</p>
                <PipelineBoard
                  key={shown.map((a) => `${a.id}:${a.status}:${new Date(a.updatedAt).getTime()}`).join("|")}
                  applications={shown}
                  nextInterviews={nextInterviews}
                  nowIso={now.toISOString()}
                />
              </>
            ) : (
              <ApplicationTable applications={shown} nowIso={now.toISOString()} />
            )}
          </div>
        </div>
      </CareerPanelProvider>
    </div>
  );
}
