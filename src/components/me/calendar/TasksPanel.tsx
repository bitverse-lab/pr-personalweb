"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiChevronDown, FiChevronRight, FiExternalLink, FiX } from "react-icons/fi";
import { getTasks } from "@/features/tasks/actions";
import TaskQuickCapture from "@/components/me/tasks/TaskQuickCapture";
import TaskCheckbox from "@/components/me/tasks/TaskCheckbox";
import DueMenu from "@/components/me/tasks/DueMenu";
import type { TaskStatus } from "@/db/schema/productivity";

interface PanelTask {
  id: string;
  title: string;
  dueDate: string | null;
  status: TaskStatus;
}

// Dated tasks first, soonest first; undated ones after, newest first (the order they came in).
const byDue = (a: PanelTask, b: PanelTask) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");

/**
 * The task list beside the calendar: add, tick, reschedule without leaving the week. It reuses the
 * Tasks page's own capture line, checkbox and due menu, so both places behave the same.
 */
export default function TasksPanel({ today, version, onChanged, onClose }: {
  today: string;
  /** Bumped by the calendar when it changes a task itself (e.g. from a grid chip). */
  version: number;
  /** A task changed here; the grid's task chips need reloading. */
  onChanged: () => void;
  onClose: () => void;
}) {
  const [tasks, setTasks] = useState<PanelTask[] | null>(null);
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(() => {
    void getTasks({ status: "all", orderBy: "dueDate", limit: 100 }).then((rows) =>
      setTasks(rows.map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate, status: t.status })))
    );
  }, []);
  useEffect(load, [load, version]);

  const saved = () => {
    load();
    onChanged();
  };

  const open = (tasks ?? []).filter((t) => t.status !== "done").sort(byDue);
  const done = (tasks ?? []).filter((t) => t.status === "done");

  const row = (t: PanelTask) => (
    <li key={t.id} className={`cal-tasks-row${t.status === "done" ? " is-done" : ""}`}>
      <TaskCheckbox taskId={t.id} status={t.status} title={t.title} onSaved={saved} />
      <div className="min-w-0">
        <span className="cal-tasks-title">{t.title}</span>
        {t.status !== "done" && <DueMenu taskId={t.id} due={t.dueDate} today={today} done={false} onSaved={saved} />}
      </div>
    </li>
  );

  return (
    <aside className="cal-tasks" aria-label="Tugas">
      <div className="cal-tasks-head">
        <h2 className="cal-tasks-h">Tugas</h2>
        <Link href="/me/tasks" className="cal-icon-btn" aria-label="Buka halaman Tugas" title="Buka halaman Tugas">
          <FiExternalLink aria-hidden />
        </Link>
        <button type="button" className="cal-icon-btn" onClick={onClose} aria-label="Tutup tugas" title="Tutup tugas">
          <FiX aria-hidden />
        </button>
      </div>
      <TaskQuickCapture today={today} onSaved={saved} />
      {tasks === null ? (
        <p className="cal-tasks-empty">Memuat…</p>
      ) : open.length === 0 ? (
        <p className="cal-tasks-empty">Tidak ada yang perlu dikerjakan. Tambahkan tugas di atas.</p>
      ) : (
        <ul className="cal-tasks-list list-unstyled">{open.map(row)}</ul>
      )}
      {done.length > 0 && (
        <>
          <button type="button" className="cal-tasks-done-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
            {showDone ? <FiChevronDown aria-hidden /> : <FiChevronRight aria-hidden />} Selesai ({done.length})
          </button>
          {showDone && <ul className="cal-tasks-list list-unstyled">{done.map(row)}</ul>}
        </>
      )}
    </aside>
  );
}
