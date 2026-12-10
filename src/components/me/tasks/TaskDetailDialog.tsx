"use client";

import SubtaskProgress from "./SubtaskProgress";
import SubtaskToggleList, { useSubtaskItems } from "./SubtaskToggleList";
import type { SubtaskDto } from "@/features/tasks/subtask-actions";
import type { TaskPriority, TaskRecurrence } from "@/db/schema/productivity";
import DialogShell from "@/components/shared/DialogShell";
import { DueText, PriorityFlag, RepeatBadge } from "./TaskMeta";
import { dayKey } from "@/features/calendar/format";

export interface TaskDetailValues {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TaskPriority | null;
  recurrence: TaskRecurrence | null;
  tags: string[];
  subtasks: SubtaskDto[];
}

export default function TaskDetailDialog({
  task,
  onClose,
  onEdit,
}: {
  task: TaskDetailValues;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { items, toggle } = useSubtaskItems(task.subtasks);

  return (
    <DialogShell title={task.title} onClose={onClose}>
      {(task.priority || task.tags.length > 0) && (
        <div className="task-meta mb-3">
          {task.recurrence && <RepeatBadge rule={task.recurrence} due={task.dueDate} />}
          {task.priority && <PriorityFlag priority={task.priority} />}
          {task.tags.map((tag) => (
            <span key={tag} className="task-tag">
              #{tag}
            </span>
          ))}
        </div>
      )}
      {task.dueDate && (
        <p className="small mb-2">
          <span className="text-muted">Tenggat:</span>{" "}
          {new Date(`${task.dueDate}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
          {" · "}
          <DueText due={task.dueDate} today={dayKey(new Date())} />
        </p>
      )}
      {task.description ? (
        <p className="mb-3" style={{ whiteSpace: "pre-wrap" }}>
          {task.description}
        </p>
      ) : (
        <p className="text-muted small mb-3">Tanpa deskripsi.</p>
      )}

      {items.length > 0 && (
        <div className="mb-3">
          <div className="d-flex align-items-center justify-content-between mb-1">
            <span className="form-label mb-0">Checklist</span>
            <SubtaskProgress subtasks={items} />
          </div>
          <SubtaskToggleList items={items} onToggle={toggle} />
        </div>
      )}

      <div className="d-flex justify-content-end gap-2">
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose}>
          Tutup
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onEdit}>
          Ubah
        </button>
      </div>
    </DialogShell>
  );
}
