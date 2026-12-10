"use client";

import { useEffect, useState, useTransition } from "react";
import { completeTask, reopenTask } from "@/features/tasks/actions";
import { recurrenceNextLabel } from "@/features/tasks/dates";
import { useToast } from "@/components/shared/ToastProvider";
import type { TaskPriority, TaskStatus } from "@/db/schema/productivity";

/**
 * A round check that ticks instantly (the server catches up), with Undo on the toast so a
 * mis-tap costs one click, not a hunt through the Done list.
 */
export default function TaskCheckbox({
  taskId,
  status,
  title,
  priority,
  onChange,
  onSaved,
}: {
  taskId: string;
  status: TaskStatus;
  title?: string;
  /** Rings the circle in the priority colour, as Todoist does; the row still says it in words. */
  priority?: TaskPriority | null;
  /** Lets the row reflect the new state (strike-through) before the list re-renders. */
  onChange?: (done: boolean) => void;
  /** After the server has the change, for lists that reload themselves. */
  onSaved?: () => void;
}) {
  const [checked, setChecked] = useState(status === "done");
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  // The server render is the source of truth once it arrives.
  useEffect(() => setChecked(status === "done"), [status]);

  const apply = (next: boolean) => {
    setChecked(next);
    onChange?.(next);
    startTransition(async () => {
      const result = next ? await completeTask(taskId) : await reopenTask(taskId);
      if (!result.ok) {
        setChecked(!next);
        onChange?.(!next);
        toast.error(result.error);
        return;
      }
      onSaved?.();
      // A repeating task says when it comes back; Undo also takes that next one away.
      const upcoming = (result.data as { next?: { dueDate: string | null } | null } | null)?.next;
      const message = next ? (upcoming?.dueDate ? `Selesai. Berikutnya ${recurrenceNextLabel(upcoming.dueDate)}` : "Tugas selesai") : "Tugas dibuka lagi";
      toast.success(message, { action: { label: "Urungkan", onClick: () => apply(!next) } });
    });
  };

  return (
    <input
      type="checkbox"
      className={`form-check-input task-check${priority ? ` task-check--${priority}` : ""}`}
      checked={checked}
      onChange={() => apply(!checked)}
      disabled={isPending}
      aria-label={title ? `Tandai "${title}" ${checked ? "belum selesai" : "selesai"}` : "Ubah status selesai tugas"}
    />
  );
}
