"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { FiX } from "react-icons/fi";
import { TaskEditForm } from "./TaskEditDialog";
import DeleteTaskButton from "./DeleteTaskButton";
import type { TaskActionsTask } from "./TaskActions";
import { useToast } from "@/components/shared/ToastProvider";

const OpenTask = createContext<(id: string) => void>(() => {});

/** Rows call this to show a task in the side panel. */
export const useOpenTask = () => useContext(OpenTask);

/**
 * The task app frame: sidebar, list and, once a task is picked, its details on the right
 * (TickTick's third column). The panel reads the task from the server's latest list by id, so
 * a save, a tick or a delete elsewhere is reflected without any syncing of its own.
 */
export default function TaskDetailProvider({ tasks, children }: { tasks: TaskActionsTask[]; children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const task = openId ? tasks.find((t) => t.id === openId) : undefined;
  const toast = useToast();

  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      // A dialog on top (delete confirm) handles its own Escape.
      if (e.key === "Escape" && !document.querySelector('[role="dialog"], [role="alertdialog"]')) setOpenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [task]);

  return (
    <OpenTask.Provider value={setOpenId}>
      <div className={`task-app${task ? " is-detail-open" : ""}`}>
        {children}
        {task && (
          <>
            <div className="task-scrim" onClick={() => setOpenId(null)} aria-hidden />
            <aside className="task-detail" aria-label="Detail tugas">
              <div className="task-detail-head">
                <h2 className="task-detail-h">Ubah tugas</h2>
                <DeleteTaskButton task={task} />
                <button type="button" className="cal-icon-btn" onClick={() => setOpenId(null)} aria-label="Tutup detail">
                  <FiX aria-hidden />
                </button>
              </div>
              <TaskEditForm
                // Fresh fields whenever the server copy changes (after a save, a reschedule, a tick).
                // Subtasks are left out: the checklist keeps its own state, and ticking one must
                // not throw away a half-typed title.
                key={JSON.stringify({ ...task, subtasks: undefined })}
                idPrefix="td"
                initialValues={task}
                onCancel={() => setOpenId(null)}
                onSaved={() => toast.success("Tugas tersimpan")}
              />
            </aside>
          </>
        )}
      </div>
    </OpenTask.Provider>
  );
}
