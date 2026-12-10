"use client";

import { useState, useTransition } from "react";
import { FiTrash2 } from "react-icons/fi";
import { deleteTask, restoreTask } from "@/features/tasks/actions";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/ToastProvider";
import type { TaskPriority, TaskRecurrence, TaskStatus } from "@/db/schema/productivity";

export interface DeletableTask {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TaskPriority | null;
  recurrence: TaskRecurrence | null;
  tags: string[];
  status: TaskStatus;
  completedAt: Date | null;
  subtasks: { title: string; done: boolean }[];
}

export default function DeleteTaskButton({ task }: { task: DeletableTask }) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const handleUndo = () => {
    startTransition(async () => {
      const result = await restoreTask({
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        priority: task.priority,
        recurrence: task.recurrence,
        tags: task.tags,
        status: task.status,
        completedAt: task.completedAt ? task.completedAt.toISOString() : null,
        subtasks: task.subtasks,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Tugas dipulihkan");
    });
  };

  const handleConfirm = () => {
    startTransition(async () => {
      const result = await deleteTask(task.id);
      setConfirming(false);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Tugas dihapus", { action: { label: "Urungkan", onClick: handleUndo } });
    });
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-outline-danger border-0"
        onClick={() => setConfirming(true)}
        aria-label="Hapus tugas"
      >
        <FiTrash2 />
      </button>
      {confirming && (
        <ConfirmDialog
          title="Hapus tugas?"
          message={`"${task.title}" akan dihapus. Kamu bisa mengurungkannya sesaat setelahnya.`}
          isPending={isPending}
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
