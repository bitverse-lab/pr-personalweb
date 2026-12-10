"use client";

import { useState } from "react";
import { FiEdit2, FiEye } from "react-icons/fi";
import TaskDetailDialog from "./TaskDetailDialog";
import TaskEditDialog from "./TaskEditDialog";
import DeleteTaskButton, { type DeletableTask } from "./DeleteTaskButton";
import type { SubtaskDto } from "@/features/tasks/subtask-actions";

export type TaskActionsTask = Omit<DeletableTask, "subtasks"> & { subtasks: SubtaskDto[] };

/** onOpen: the list edits in its side panel; without it (board) the dialogs open instead. */
export default function TaskActions({ task, onOpen }: { task: TaskActionsTask; onOpen?: () => void }) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  return (
    <>
      {!onOpen && (
        <button
          type="button"
          className="btn btn-sm btn-outline-primary border-0"
          onClick={() => setDetailOpen(true)}
          aria-label="Lihat detail tugas"
        >
          <FiEye />
        </button>
      )}
      <button
        type="button"
        className="btn btn-sm btn-outline-primary border-0"
        onClick={() => (onOpen ? onOpen() : setEditOpen(true))}
        aria-label="Ubah tugas"
      >
        <FiEdit2 />
      </button>
      <DeleteTaskButton task={task} />

      {detailOpen && (
        <TaskDetailDialog
          task={task}
          onClose={() => setDetailOpen(false)}
          onEdit={() => {
            setDetailOpen(false);
            setEditOpen(true);
          }}
        />
      )}
      {editOpen && (
        <TaskEditDialog
          initialValues={{
            id: task.id,
            title: task.title,
            description: task.description,
            dueDate: task.dueDate,
            priority: task.priority,
            recurrence: task.recurrence,
            tags: task.tags,
            subtasks: task.subtasks,
          }}
          onClose={() => setEditOpen(false)}
        />
      )}
    </>
  );
}
