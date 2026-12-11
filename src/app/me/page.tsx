import { auth } from "@/server/auth";
import TasksSection from "@/components/me/overview/TasksSection";
import CalendarSection from "@/components/me/overview/CalendarSection";
import CareerSection from "@/components/me/overview/CareerSection";
import HealthSection, { type HealthSummary } from "@/components/me/overview/HealthSection";
import { getHealthDashboard } from "@/features/health/dashboard-actions";
import JournalSection, { type JournalSummaryData } from "@/components/me/overview/JournalSection";
import { getJournalOverview } from "@/features/content/journal-actions";
import { getMyArticles } from "@/features/content/article-actions";
import Link from "next/link";
import { getUnreadMessageCount } from "@/features/contact/actions";
import QuickCapture from "@/components/me/overview/QuickCapture";
import SetupChecklist from "@/components/me/overview/SetupChecklist";
import { getDemoStatus, getSetupChecklist } from "@/features/setup/actions";
import ProductivitySection from "@/components/me/overview/ProductivitySection";
import MiniCalendar from "@/components/me/overview/MiniCalendar";
import OverviewDndProvider from "@/components/me/overview/OverviewDndProvider";
import { getTasks } from "@/features/tasks/actions";
import { getCalendarEvents } from "@/features/calendar/actions";
import { getApplicationStatusCounts, getInterviews } from "@/features/career/actions";
import { getTaskCompletionActivity, getOverdueTaskCount } from "@/features/tasks/analytics";
import { toTaskPreview } from "@/features/tasks/mappers";
import { toCalendarEventInput, toEventPreview } from "@/features/calendar/mappers";
import { expandSeries } from "@/features/calendar/recurrence";
import { untilLabel } from "@/features/career/insights";
import { getUserTimeZone } from "@/lib/timezone";
import StatCard from "@/components/me/StatCard";
import { CLOSED_STATUSES } from "@/features/career/status";
import { FiAlertCircle, FiBook, FiBriefcase, FiCalendar, FiCheckSquare, FiHeart } from "react-icons/fi";

// WorldNIC's dashboard greets by time of day; the hour is the owner's, not the server's.
function greeting(hour: number) {
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 19) return "Selamat sore";
  return "Selamat malam";
}

export default async function MeOverviewPage() {
  const session = await auth();
  const firstName = session?.user?.name?.split(" ")[0] ?? "there";

  const now = new Date();
  const sevenDaysOut = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const [tasks, events, activity, monthEvents, overdue, statusCounts, interviewRows, health, journal, articleInfo, checklist, unreadMessages, demoLoaded] = await Promise.all([
    getTasks({ status: "open", orderBy: "dueDate", limit: 5 }),
    // No row limit: repeating events started long ago sort first and would crowd out this week's.
    getCalendarEvents({ start: now.toISOString(), end: sevenDaysOut.toISOString() }),
    getTaskCompletionActivity(),
    getCalendarEvents({ start: monthStart.toISOString(), end: monthEnd.toISOString() }),
    getOverdueTaskCount(),
    getApplicationStatusCounts(),
    getInterviews({ start: now.toISOString(), end: new Date(now.getTime() + 30 * 86400000).toISOString() }),
    getHealthDashboard(),
    getJournalOverview({ limit: 3 }),
    getMyArticles(),
    getSetupChecklist(),
    getUnreadMessageCount(),
    getDemoStatus(),
  ]);

  const journalSummary: JournalSummaryData = {
    today: journal.today,
    todayWords: journal.todayEntry.words,
    streak: journal.stats.streak,
    entries: journal.list.map((e) => ({
      id: e.id,
      title: e.title || e.snippet.slice(0, 60) || "Catatan tanpa judul",
      dateLabel: new Date(`${e.date}T00:00:00Z`).toLocaleDateString("id-ID", { month: "short", day: "numeric", timeZone: "UTC" }),
    })),
    drafts: articleInfo.counts.draft ?? 0,
    published: articleInfo.counts.published ?? 0,
  };

  const healthSummary: HealthSummary = {
    caloriesToday: health.day.totals.calories,
    calorieTarget: health.day.targets.calories,
    waterMl: health.day.waterMl,
    waterTarget: health.day.targets.waterMl,
    latestWeightKg: health.weight.latest?.weightKg ?? null,
    sevenDayAverageKg: health.weight.sevenDayAverage,
    weekWorkouts: health.workouts.week.count,
    weekWorkoutTarget: health.workouts.week.target,
    activeWorkout: health.workouts.active,
  };

  const careerSummary = {
    counts: Object.fromEntries(statusCounts.map((row) => [row.status, row.count])),
    interviews: interviewRows
      .filter((row) => row.status === "scheduled" && row.startAt >= now)
      .slice(0, 3)
      .map((row) => ({
        id: row.id,
        applicationId: row.applicationId,
        title: `${row.companyName} — ${row.roleTitle}`,
        whenLabel: untilLabel(row.startAt, now),
      })),
  };
  const taskPreviews = tasks.map((t) => toTaskPreview(t, health.today));
  // shortcut: repeats expand in the server's timezone here. Daily and weekly rules land right for a
  // fixed-offset zone like Jakarta; a multi-day or monthly rule on an early-morning event can be off by
  // a day. Upgrade by expanding with the owner's tz if that ever shows.
  const asRows = (list: ReturnType<typeof toCalendarEventInput>[]) =>
    list.map((e) => ({ ...e, color: e.color ?? null, startAt: new Date(e.start), endAt: new Date(e.end) }));
  const upcoming = asRows(expandSeries(events.map(toCalendarEventInput), now, sevenDaysOut))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
    .slice(0, 5);
  const monthDays = asRows(expandSeries(monthEvents.map(toCalendarEventInput), monthStart, monthEnd));
  // Event days in the owner's timezone; toISOString() put an early-morning event on the day before.
  const timeZone = await getUserTimeZone();
  const localDay = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
  const activeApplications = statusCounts.filter((row) => !CLOSED_STATUSES.includes(row.status)).reduce((sum, row) => sum + row.count, 0);
  const markers = [
    ...monthDays.map((event) => ({ date: localDay.format(event.startAt) })),
    ...tasks.filter((task) => task.dueDate).map((task) => ({ date: task.dueDate! })),
  ];

  return (
    <OverviewDndProvider>
      <div className="container-fluid py-4 px-4">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-4">
          <div className="me-page-header mb-0">
            <h1 className="h4 mb-1">
              {greeting(hour)}, {firstName}
            </h1>
            <p className="me-page-desc text-muted mb-0">Ini yang terjadi hari ini.</p>
          </div>
          <div className="d-flex gap-2">
            <Link href="/me/calendar" className="btn btn-outline-secondary d-inline-flex align-items-center gap-2">
              <FiCalendar aria-hidden /> Kalender
            </Link>
            <Link href="/me/tasks" className="btn btn-primary d-inline-flex align-items-center gap-2">
              <FiCheckSquare aria-hidden /> Kelola tugas
            </Link>
          </div>
        </div>

        <div className="me-stat-grid mb-4">
          <StatCard
            href="/me/tasks"
            icon={FiAlertCircle}
            tone={overdue > 0 ? "red" : "green"}
            label="Tugas terlambat"
            value={overdue}
            badge={overdue > 0 ? { text: "perlu dicek", tone: "danger" } : { text: "aman", tone: "success" }}
            hint={overdue > 0 ? "lewat tenggat dan belum selesai" : "semua tugas sesuai jadwal"}
          />
          <StatCard href="/me/career" icon={FiBriefcase} tone="yellow" label="Lamaran aktif" value={activeApplications} hint="belum ditolak atau mundur" />
          <StatCard
            href="/me/health/workouts"
            icon={FiHeart}
            tone="orange"
            label="Latihan minggu ini"
            value={healthSummary.weekWorkoutTarget ? `${healthSummary.weekWorkouts}/${healthSummary.weekWorkoutTarget}` : healthSummary.weekWorkouts}
            badge={healthSummary.weekWorkoutTarget && healthSummary.weekWorkouts >= healthSummary.weekWorkoutTarget ? { text: "target tercapai", tone: "success" } : undefined}
            hint="sesi latihan selesai"
          />
          <StatCard
            href="/me/journal"
            icon={FiBook}
            tone="purple"
            label="Streak jurnal"
            value={`${journal.stats.streak} hari`}
            hint={journal.todayEntry.words > 0 ? "sudah menulis hari ini" : "belum menulis hari ini"}
          />
        </div>

        {demoLoaded && (
          <div className="alert alert-warning py-2" role="status">
            Data demo sedang dimuat. Hapus sebelum membagikan situsmu: <code>pnpm db:seed:clean</code>
          </div>
        )}
        {unreadMessages > 0 && (
          <div className="alert alert-primary d-flex flex-wrap justify-content-between align-items-center gap-2 py-2" role="status">
            <span>
              Kamu punya <strong>{unreadMessages}</strong> pesan belum dibaca dari formulir kontak.
            </span>
            <Link href="/me/inbox?filter=unread" className="btn btn-sm btn-primary">Buka kotak masuk</Link>
          </div>
        )}
        <SetupChecklist items={checklist} />
        <QuickCapture today={health.today} />

        <div className="row row-cols-1 row-cols-md-2 g-4">
          <div className="col">
            <TasksSection tasks={taskPreviews} />
          </div>
          <div className="col">
            <MiniCalendar markers={markers} today={health.today} />
          </div>
          <div className="col">
            <CalendarSection events={upcoming.map(toEventPreview)} />
          </div>
          <div className="col">
            <CareerSection summary={careerSummary} />
          </div>
          <div className="col">
            <HealthSection summary={healthSummary} />
          </div>
          <div className="col">
            <JournalSection summary={journalSummary} />
          </div>
          {/* Full width: alone in half a row it left an empty column beside it. */}
          <div className="col col-md-12">
            <ProductivitySection activity={activity} overdue={overdue} today={health.today} />
          </div>
        </div>
      </div>
    </OverviewDndProvider>
  );
}
