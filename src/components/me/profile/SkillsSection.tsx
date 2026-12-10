"use client";

import { useState, useTransition } from "react";
import { FiEdit2, FiPlus, FiStar, FiTrash2 } from "react-icons/fi";
import { createSkill, deleteSkill, reorderItems, updateSkill, type ProfileData } from "@/features/profile/actions";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import { useToast } from "@/components/shared/ToastProvider";
import { MoveButtons, moveItem } from "./shared";
import DialogShell from "@/components/shared/DialogShell";

type Skill = ProfileData["skills"][number];

function SkillDialog({ item, onClose }: { item?: Skill; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [category, setCategory] = useState(item?.category ?? "");
  const [level, setLevel] = useState(item?.level ?? 80);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const data = { name, category, level };
      const result = item ? await updateSkill({ id: item.id, data }) : await createSkill(data);
      if (!result.ok) return setError(result.error);
      toast.success(item ? "Keahlian diperbarui" : "Keahlian ditambahkan");
      onClose();
    });
  };

  return (
    <DialogShell title={item ? "Ubah keahlian" : "Tambah keahlian"} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="mb-2"><label className="form-label small mb-1" htmlFor="s-name">Keahlian</label><input id="s-name" className="form-control" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></div>
        <div className="mb-2"><label className="form-label small mb-1" htmlFor="s-cat">Kategori (opsional)</label><input id="s-cat" className="form-control" maxLength={40} placeholder="mis. Frontend" value={category} onChange={(e) => setCategory(e.target.value)} /></div>
        <div className="mb-3">
          <label className="form-label small mb-1" htmlFor="s-level">Proficiency: {level}%</label>
          <input id="s-level" type="range" min={0} max={100} step={5} className="form-range" value={level} onChange={(e) => setLevel(Number(e.target.value))} />
        </div>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={onClose} disabled={isPending}>Batal</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={isPending || !name.trim()}>Simpan</button>
        </div>
      </form>
    </DialogShell>
  );
}

export default function SkillsSection({ items }: { items: Skill[] }) {
  const [list, setList] = useState(items);
  const [editing, setEditing] = useState<Skill | "new" | null>(null);
  const [deleting, setDeleting] = useState<Skill | null>(null);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const ids = JSON.stringify(items);
  const [seen, setSeen] = useState(ids);
  if (seen !== ids) {
    setSeen(ids);
    setList(items);
  }

  const move = (index: number, delta: -1 | 1) => {
    const next = moveItem(list, index, delta);
    setList(next);
    startTransition(async () => {
      const r = await reorderItems({ kind: "skills", ids: next.map((i) => i.id) });
      if (!r.ok) toast.error(r.error);
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const it = deleting;
    startTransition(async () => {
      const r = await deleteSkill(it.id);
      setDeleting(null);
      if (!r.ok) return toast.error(r.error);
      toast.success("Keahlian dihapus", { action: { label: "Urungkan", onClick: () => void createSkill({ name: it.name, category: it.category ?? "", level: it.level }).then((x) => (x.ok ? toast.success("Dipulihkan") : toast.error(x.error))) } });
    });
  };

  return (
    <div className="card rounded shadow-sm">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h6 className="mb-0">Keahlian</h6>
          <button type="button" className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1" onClick={() => setEditing("new")}><FiPlus /> Tambah</button>
        </div>
        {list.length === 0 ? (
          <EmptyState icon={FiStar} title="Belum ada keahlian" description="Keahlian dikelompokkan menurut kategorinya (layer) di situs publik dan CV. Tingkat kemahiran tetap pribadi." />
        ) : (
          <ul className="list-unstyled mb-0">
            {list.map((s, i) => (
              <li key={s.id} className="d-flex align-items-center gap-2 py-2 border-top">
                <div className="flex-grow-1 min-w-0">
                  <div className="d-flex justify-content-between small">
                    <span>{s.name}{s.category && <span className="text-muted"> · {s.category}</span>}</span>
                    <span className="text-muted">{s.level}%</span>
                  </div>
                  <div className="progress" style={{ height: 6 }} role="progressbar" aria-label={`kemahiran ${s.name}`} aria-valuenow={s.level} aria-valuemin={0} aria-valuemax={100}>
                    <div className="progress-bar" style={{ width: `${s.level}%` }} />
                  </div>
                </div>
                <div className="text-nowrap">
                  <MoveButtons index={i} count={list.length} onMove={(d) => move(i, d)} />
                  <button type="button" className="btn btn-sm btn-outline-primary border-0" aria-label={`Ubah ${s.name}`} onClick={() => setEditing(s)}><FiEdit2 /></button>
                  <button type="button" className="btn btn-sm btn-outline-danger border-0" aria-label={`Hapus ${s.name}`} onClick={() => setDeleting(s)}><FiTrash2 /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing && <SkillDialog item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmDialog title="Hapus keahlian?" message={`"${deleting.name}" akan dihapus. Kamu bisa mengurungkannya sesaat setelahnya.`} isPending={isPending} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />}
    </div>
  );
}
