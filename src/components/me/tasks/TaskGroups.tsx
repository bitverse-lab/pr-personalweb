"use client";

import { useState } from "react";
import { FiChevronDown, FiChevronRight, FiPlus } from "react-icons/fi";
import TaskListItem from "./TaskListItem";
import TaskQuickCapture from "./TaskQuickCapture";
import { addDaysTo, type TaskGroupKey } from "@/features/tasks/dates";
import type { TaskActionsTask } from "./TaskActions";
import type { TaskStatus } from "@/db/schema/productivity";
import AnimatedList from "@/components/shared/AnimatedList";

type Row = TaskActionsTask & { status: TaskStatus };

/** Tasks in planning order, each group with a count. Done folds away unless it is all you asked for. */
export default function TaskGroups({
  groups,
  today,
  doneOpen,
  presetTag,
}: {
  groups: { key: TaskGroupKey; label: string; tasks: Row[] }[];
  today: string;
  doneOpen: boolean;
  presetTag?: string;
}) {
  const [showDone, setShowDone] = useState(doneOpen);
  const [adding, setAdding] = useState<TaskGroupKey | null>(null);
  // Groups that name one day (or none) can take a new task in place, Todoist-style.
  const presetFor: Partial<Record<TaskGroupKey, string | undefined>> = { today, tomorrow: addDaysTo(today, 1), nodate: undefined };

  return (
    <div className="task-groups">
      {groups.map((group) => {
        const foldable = group.key === "done" && !doneOpen;
        const open = !foldable || showDone;
        return (
          <section key={group.key} id={`group-${group.key}`} className={`task-group task-group--${group.key}`} aria-labelledby={`group-${group.key}-h`}>
            <h2 id={`group-${group.key}-h`} className="task-group-h">
              {foldable ? (
                <button type="button" className="task-group-fold" aria-expanded={open} onClick={() => setShowDone((v) => !v)}>
                  {open ? <FiChevronDown aria-hidden /> : <FiChevronRight aria-hidden />}
                  {group.label}
                  <span className="task-group-count">{group.tasks.length}</span>
                </button>
              ) : (
                <>
                  {group.label}
                  <span className="task-group-count">{group.tasks.length}</span>
                </>
              )}
            </h2>
            {open && (
              <AnimatedList as="ul" className="list-unstyled mb-0">
                {group.tasks.map((task) => (
                  <TaskListItem key={task.id} task={task} today={today} />
                ))}
              </AnimatedList>
            )}
            {group.key in presetFor &&
              (adding === group.key ? (
                <div className="task-add-inline">
                  <TaskQuickCapture
                    today={today}
                    presetDue={presetFor[group.key]}
                    presetTag={presetTag}
                    inputId={`task-add-${group.key}`}
                    onClose={() => setAdding(null)}
                  />
                </div>
              ) : (
                <button type="button" className="task-add-btn" onClick={() => setAdding(group.key)}>
                  <FiPlus aria-hidden /> Tambah tugas<span className="visually-hidden"> ke {group.label}</span>
                </button>
              ))}
          </section>
        );
      })}
    </div>
  );
}
