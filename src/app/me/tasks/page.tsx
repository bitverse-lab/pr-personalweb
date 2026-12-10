import Link from "next/link";
import { Suspense } from "react";
import { FiCalendar, FiCheckCircle, FiCheckSquare, FiHash, FiInbox, FiSun } from "react-icons/fi";
import MePageHeader from "@/components/me/MePageHeader";
import EmptyState from "@/components/shared/EmptyState";
import TaskQuickCapture from "@/components/me/tasks/TaskQuickCapture";
import TaskGroups from "@/components/me/tasks/TaskGroups";
import TaskSearch from "@/components/me/tasks/TaskSearch";
import TaskShortcuts from "@/components/me/tasks/TaskShortcuts";
import TaskDetailProvider from "@/components/me/tasks/TaskDetailPanel";
import TaskBoard from "@/components/me/tasks/board/TaskBoard";
import { getTasks } from "@/features/tasks/actions";
import { getSubtasksForTasks, type SubtaskDto } from "@/features/tasks/subtask-actions";
import { daysBetween, groupTasks } from "@/features/tasks/dates";
import { todayInUserTz } from "@/lib/timezone";

// The sidebar's smart lists (Todoist / Things): what is due now, what is coming, everything, done.
const LISTS = [
  { value: "all", label: "Semua tugas", icon: FiInbox },
  { value: "today", label: "Hari ini", icon: FiSun },
  { value: "upcoming", label: "Mendatang", icon: FiCalendar },
  { value: "done", label: "Selesai", icon: FiCheckCircle },
] as const;

const VIEW_TABS = [
  { value: "list", label: "Daftar" },
  { value: "board", label: "Papan" },
] as const;

type ListValue = (typeof LISTS)[number]["value"];
type ViewValue = (typeof VIEW_TABS)[number]["value"];

function toList(params: { list?: string; status?: string }): ListValue {
  if (LISTS.some((l) => l.value === params.list)) return params.list as ListValue;
  // Old links (?status=completed) still land somewhere sensible.
  return params.status === "completed" ? "done" : "all";
}

function isViewValue(value: string | undefined): value is ViewValue {
  return VIEW_TABS.some((tab) => tab.value === value);
}

function buildHref(params: { list?: string; view?: string; q?: string; tag?: string }) {
  const query = new URLSearchParams();
  if (params.list && params.list !== "all") query.set("list", params.list);
  if (params.view && params.view !== "list") query.set("view", params.view);
  if (params.tag) query.set("tag", params.tag);
  if (params.q) query.set("q", params.q);
  const text = query.toString();
  return text ? `/me/tasks?${text}` : "/me/tasks";
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: { list?: string; status?: string; view?: string; q?: string; tag?: string };
}) {
  const view = isViewValue(searchParams.view) ? searchParams.view : "list";
  const list = toList(searchParams);
  const q = searchParams.q?.trim().slice(0, 100) || undefined;
  const tag = searchParams.tag?.trim().slice(0, 50) || undefined;
  // "Today" is the owner's calendar day (tz cookie), so "overdue" flips at their midnight, not UTC's.
  const [all, today] = await Promise.all([getTasks({ status: "all", q }), todayInUserTz()]);
  const allSubtasks = await getSubtasksForTasks(all.map((task) => task.id));

  const subtasksByTask = new Map<string, SubtaskDto[]>();
  for (const subtask of allSubtasks) {
    subtasksByTask.set(subtask.taskId, [...(subtasksByTask.get(subtask.taskId) ?? []), subtask]);
  }
  const enriched = all.map((task) => ({ ...task, subtasks: subtasksByTask.get(task.id) ?? [] }));
  const tagged = tag ? enriched.filter((t) => t.tags.includes(tag)) : enriched;

  const open = tagged.filter((t) => t.status !== "done");
  const due = (t: (typeof open)[number]) => (t.dueDate ? daysBetween(today, t.dueDate) : null);
  const inList: Record<ListValue, (t: (typeof tagged)[number]) => boolean> = {
    all: () => true,
    today: (t) => t.status !== "done" && due(t) !== null && due(t)! <= 0,
    upcoming: (t) => t.status !== "done" && due(t) !== null && due(t)! > 0,
    done: (t) => t.status === "done",
  };
  const counts: Record<ListValue, number> = {
    all: open.length,
    today: open.filter(inList.today).length,
    upcoming: open.filter(inList.upcoming).length,
    done: tagged.filter(inList.done).length,
  };
  const overdue = open.filter((t) => due(t) !== null && due(t)! < 0).length;

  // Tags over open tasks, busiest first: the sidebar's "labels".
  const tagCounts = new Map<string, number>();
  for (const t of enriched) if (t.status !== "done") for (const name of t.tags) tagCounts.set(name, (tagCounts.get(name) ?? 0) + 1);
  if (tag && !tagCounts.has(tag)) tagCounts.set(tag, 0);
  const tags = Array.from(tagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const listed = tagged.filter(inList[list]);
  const groups = groupTasks(listed, today);
  const current = LISTS.find((l) => l.value === list)!;

  const empty = {
    all: { title: "Belum ada tugas", description: "Tambahkan tugas pertamamu di atas." },
    today: { title: "Tidak ada tenggat hari ini", description: "Nikmati, atau tarik tugas dari Mendatang." },
    upcoming: { title: "Tidak ada jadwal", description: "Tugas dengan tanggal mendatang muncul di sini." },
    done: { title: "Belum ada yang selesai", description: undefined },
  }[list];

  return (
    <div className="container-fluid py-4 px-4">
      <TaskShortcuts />
      <MePageHeader title="Tugas" description="Lacak yang perlu diselesaikan. Tekan n untuk tugas baru, / untuk mencari." />

      <div className="card rounded shadow-sm">
        <TaskDetailProvider tasks={enriched}>
          <nav className="task-side" aria-label="Daftar tugas">
            <ul className="task-nav">
              {LISTS.map(({ value, label, icon: Icon }) => (
                <li key={value}>
                  <Link
                    href={buildHref({ list: value, q, tag })}
                    className={`task-nav-item${view === "list" && list === value ? " is-active" : ""}`}
                    aria-current={view === "list" && list === value ? "page" : undefined}
                  >
                    <Icon aria-hidden className={`task-nav-icon task-nav-icon--${value}`} />
                    <span className="task-nav-label">{label}</span>
                    {value !== "done" && counts[value] > 0 && (
                      <span className={`task-nav-count${value === "today" && overdue > 0 ? " is-alert" : ""}`} title={value === "today" && overdue > 0 ? `${overdue} terlambat` : undefined}>
                        {counts[value]}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
            {tags.length > 0 && (
              <>
                <h2 className="task-side-h">Tag</h2>
                <ul className="task-nav">
                  {tags.map(([name, count]) => (
                    <li key={name}>
                      <Link
                        href={buildHref({ list, view, q, tag: tag === name ? undefined : name })}
                        className={`task-nav-item${tag === name ? " is-active" : ""}`}
                        aria-current={tag === name ? "true" : undefined}
                        title={tag === name ? "Tampilkan semua tag" : `Hanya #${name}`}
                      >
                        <FiHash aria-hidden className="task-nav-icon" />
                        <span className="task-nav-label">{name}</span>
                        {count > 0 && <span className="task-nav-count">{count}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </nav>

          <div className="task-main">
            <div className="task-head">
              <h2 className="task-head-title">
                {view === "board" ? "Papan" : current.label}
                {tag && <span className="task-head-tag"> · #{tag}</span>}
              </h2>
              <Suspense fallback={null}>
                <TaskSearch />
              </Suspense>
              <div className="btn-group" role="group" aria-label="Tata letak">
                {VIEW_TABS.map((tab) => (
                  <Link
                    key={tab.value}
                    href={buildHref({ list, view: tab.value, q, tag })}
                    aria-current={view === tab.value ? "true" : undefined}
                    className={`btn btn-sm ${view === tab.value ? "btn-primary" : "btn-outline-primary"}`}
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>
            </div>

            {list !== "done" && (
              // Adding from Today means today, so the new task does not vanish from the list.
              <TaskQuickCapture today={today} presetDue={view === "list" && list === "today" ? today : undefined} presetTag={tag} />
            )}

            {(q || tag) && (
              <p className="task-filter-note">
                {q && (
                  <>
                    Cocok dengan <strong>{q}</strong> · <Link href={buildHref({ list, view, tag })}>Hapus pencarian</Link>
                  </>
                )}
                {q && tag && " · "}
                {tag && (
                  <>
                    Bertag <strong>#{tag}</strong> · <Link href={buildHref({ list, view, q })}>Semua tag</Link>
                  </>
                )}
              </p>
            )}

            {view === "board" ? (
              <div className="mt-3">
                <TaskBoard key={tagged.map((t) => `${t.id}:${t.status}:${t.dueDate}:${t.subtasks.length}`).join("|")} tasks={tagged} today={today} />
              </div>
            ) : listed.length === 0 ? (
              <EmptyState
                icon={FiCheckSquare}
                title={q || tag ? "Tidak ada tugas yang cocok" : empty.title}
                description={q || tag ? "Coba kata kunci atau tag lain." : empty.description}
                className="mt-3"
              />
            ) : (
              <TaskGroups groups={groups} today={today} doneOpen={list === "done"} presetTag={tag} />
            )}
          </div>
        </TaskDetailProvider>
      </div>
    </div>
  );
}
