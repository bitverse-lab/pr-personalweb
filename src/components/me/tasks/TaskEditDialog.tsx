"use client";

import { useState, useTransition } from "react";
import { updateTask } from "@/features/tasks/actions";
import type { SubtaskDto } from "@/features/tasks/subtask-actions";
import SubtaskChecklist from "./SubtaskChecklist";
import type { TaskPriority, TaskRecurrence } from "@/db/schema/productivity";
import { RECURRENCES, recurrenceLabel } from "@/features/tasks/dates";
import DialogShell from "@/components/shared/DialogShell";

export interface TaskEditValues {
  id: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: TaskPriority | null;
  recurrence?: TaskRecurrence | null;
  tags?: string[];
  subtasks?: SubtaskDto[];
}

interface TaskEditDialogProps {
  initialValues: TaskEditValues;
  onClose: () => void;
}

export default function TaskEditDialog({ initialValues, onClose }: TaskEditDialogProps) {
  return (
    <DialogShell title="Ubah tugas" onClose={onClose}>
      <TaskEditForm initialValues={initialValues} onCancel={onClose} onSaved={onClose} />
    </DialogShell>
  );
}

/** The edit fields plus the checklist, shared by the dialog (board) and the side panel (list). */
export function TaskEditForm({
  initialValues,
  onCancel,
  onSaved,
  idPrefix = "te",
}: {
  initialValues: TaskEditValues;
  onCancel: () => void;
  onSaved: () => void;
  idPrefix?: string;
}) {
  const [title, setTitle] = useState(initialValues.title);
  const [description, setDescription] = useState(initialValues.description ?? "");
  const [dueDate, setDueDate] = useState(initialValues.dueDate ?? "");
  const [priority, setPriority] = useState<TaskPriority | "">(initialValues.priority ?? "");
  const [recurrence, setRecurrence] = useState<TaskRecurrence | "">(initialValues.recurrence ?? "");
  const [tagsInput, setTagsInput] = useState((initialValues.tags ?? []).join(", "));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const tags = tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    startTransition(async () => {
      const result = await updateTask({
        id: initialValues.id,
        title,
        // null, not undefined: emptying a field in the form must actually clear it.
        description: description.trim() || null,
        dueDate: dueDate || null,
        priority: priority || null,
        recurrence: recurrence || null,
        tags,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved();
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="mb-3">
          <label className="form-label" htmlFor={`${idPrefix}-title`}>Judul</label>
          <input id={`${idPrefix}-title`}
            name="title"
            className="form-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor={`${idPrefix}-description`}>Deskripsi</label>
          <textarea id={`${idPrefix}-description`}
            name="description"
            className="form-control"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="row">
          <div className="col-6 mb-3">
            <label className="form-label" htmlFor={`${idPrefix}-dueDate`}>Tenggat</label>
            <input id={`${idPrefix}-dueDate`}
              name="dueDate"
              type="date"
              className="form-control"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="col-6 mb-3">
            <label className="form-label" htmlFor={`${idPrefix}-priority`}>Prioritas</label>
            <select id={`${idPrefix}-priority`}
              name="priority"
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority | "")}
            >
              <option value="">Tidak ada</option>
              <option value="low">Rendah</option>
              <option value="medium">Sedang</option>
              <option value="high">Tinggi</option>
            </select>
          </div>
          <div className="col-12 mb-3">
            <label className="form-label" htmlFor={`${idPrefix}-repeat`}>Ulangi</label>
            <select id={`${idPrefix}-repeat`} className="form-select" value={recurrence} onChange={(e) => setRecurrence(e.target.value as TaskRecurrence | "")} aria-describedby={`${idPrefix}-repeat-help`}>
              <option value="">Tidak berulang</option>
              {RECURRENCES.map((r) => (
                <option key={r} value={r}>{recurrenceLabel(r, dueDate || null)}</option>
              ))}
            </select>
            <div id={`${idPrefix}-repeat-help`} className="form-text">Menceklisnya akan menjadwalkan yang berikutnya.</div>
          </div>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor={`${idPrefix}-tags`}>Tag</label>
          <input id={`${idPrefix}-tags`}
            name="tags"
            className="form-control"
            placeholder="tag, dipisah, koma"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onCancel} disabled={isPending}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={isPending || !title.trim()}>
            Simpan
          </button>
        </div>
      </form>
      <hr />
      <SubtaskChecklist taskId={initialValues.id} initial={initialValues.subtasks ?? []} />
    </>
  );
}
