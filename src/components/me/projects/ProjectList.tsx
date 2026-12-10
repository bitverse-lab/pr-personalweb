"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { FiArchive, FiArrowDown, FiArrowUp, FiExternalLink, FiFolder, FiRotateCcw, FiStar, FiTrash2 } from "react-icons/fi";
import { deleteProject, reorderProjects, restoreProject, setProjectFeatured, setProjectStatus } from "@/features/projects/actions";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import { useToast } from "@/components/shared/ToastProvider";
import TranslationBadge from "@/components/me/TranslationBadge";
import ArticleStatusBadge from "@/components/me/content/ArticleStatusBadge";
import type { ProjectListItem } from "@/server/services/project-service";
import AnimatedList from "@/components/shared/AnimatedList";

export default function ProjectList({ items, filtered }: { items: ProjectListItem[]; filtered: boolean }) {
  const [list, setList] = useState(items);
  const [target, setTarget] = useState<ProjectListItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  // follow the server after revalidation
  const key = JSON.stringify(items);
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setList(items);
  }

  const move = (index: number, delta: -1 | 1) => {
    const j = index + delta;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[index], next[j]] = [next[j], next[index]];
    setList(next);
    startTransition(async () => {
      const r = await reorderProjects({ ids: next.map((p) => p.id) });
      if (!r.ok) toast.error(r.error);
    });
  };

  const toggleFeatured = (p: ProjectListItem) =>
    startTransition(async () => {
      const r = await setProjectFeatured({ id: p.id, featured: !p.featured });
      if (!r.ok) toast.error(r.error);
    });

  const changeStatus = (p: ProjectListItem, status: "draft" | "archived") =>
    startTransition(async () => {
      const r = await setProjectStatus({ id: p.id, status });
      if (!r.ok) return toast.error(r.error);
      toast.success(status === "archived" ? "Proyek diarsipkan" : "Dikembalikan ke draf");
    });

  const confirmDelete = () => {
    if (!target) return;
    const p = target;
    startTransition(async () => {
      const r = await deleteProject(p.id);
      setTarget(null);
      if (!r.ok) return toast.error(r.error);
      const snapshot = r.data;
      toast.success("Proyek dihapus", { action: { label: "Urungkan", onClick: () => void restoreProject(snapshot).then((x) => (x.ok ? toast.success("Proyek dipulihkan") : toast.error(x.error))) } });
    });
  };

  if (list.length === 0) {
    return (
      <EmptyState
        icon={FiFolder}
        title={filtered ? "Tidak ada proyek yang cocok" : "Belum ada proyek"}
        description={filtered ? "Coba filter atau kata kunci lain." : "Tambahkan proyek pertamamu — tetap pribadi sampai kamu menerbitkannya."}
      />
    );
  }

  return (
    <>
      <AnimatedList as="ul" className="list-unstyled mb-0">
        {list.map((p, i) => (
          <li key={p.id} className="d-flex flex-wrap align-items-center gap-3 py-3 border-top">
            <Link href={`/me/projects/${p.id}`} className="flex-shrink-0" aria-label={`Ubah ${p.title || "proyek tanpa judul"}`}>
              {p.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.coverUrl} alt="" style={{ width: 84, height: 60, objectFit: "cover", borderRadius: 6 }} />
              ) : (
                <div className="bg-light d-flex align-items-center justify-content-center" style={{ width: 84, height: 60, borderRadius: 6 }}>
                  <FiFolder className="text-muted" aria-hidden />
                </div>
              )}
            </Link>
            <Link href={`/me/projects/${p.id}`} className="flex-grow-1 text-decoration-none text-dark min-w-0" style={{ flexBasis: 160 }}>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <strong className="text-truncate">{p.title || "Proyek tanpa judul"}</strong>
                <ArticleStatusBadge status={p.status} />
                <TranslationBadge translations={p.translations} fields={["title", "summary", "outcome"]} />
                {p.category && <span className="badge bg-light text-dark">{p.category}</span>}
              </div>
              {p.summary && <div className="text-muted small text-truncate">{p.summary}</div>}
              {p.technologies.length > 0 && <div className="text-muted small text-truncate">{p.technologies.join(" · ")}</div>}
            </Link>
            <div className="text-nowrap ms-auto">
              <button type="button" className="btn btn-sm border-0 p-1" aria-label={p.featured ? `Hapus ${p.title} dari beranda` : `Tampilkan ${p.title} di beranda`} aria-pressed={p.featured} title="Tampilkan di beranda" disabled={isPending} onClick={() => toggleFeatured(p)}>
                <FiStar className={p.featured ? "text-warning" : "text-muted"} fill={p.featured ? "currentColor" : "none"} />
              </button>
              {!filtered && (
                <>
                  <button type="button" className="btn btn-sm border-0 p-1" aria-label="Naikkan" disabled={i === 0 || isPending} onClick={() => move(i, -1)}><FiArrowUp /></button>
                  <button type="button" className="btn btn-sm border-0 p-1" aria-label="Turunkan" disabled={i === list.length - 1 || isPending} onClick={() => move(i, 1)}><FiArrowDown /></button>
                </>
              )}
              {p.status === "published" && (
                <Link href={`/projects/${p.slug}`} target="_blank" className="btn btn-sm btn-outline-primary border-0" aria-label={`Lihat ${p.title} di situs`}><FiExternalLink /></Link>
              )}
              {p.status === "archived" ? (
                <button type="button" className="btn btn-sm btn-outline-primary border-0" aria-label={`Kembalikan ${p.title} ke draf`} disabled={isPending} onClick={() => changeStatus(p, "draft")}><FiRotateCcw /></button>
              ) : (
                <button type="button" className="btn btn-sm btn-outline-secondary border-0" aria-label={`Arsipkan ${p.title}`} disabled={isPending} onClick={() => changeStatus(p, "archived")}><FiArchive /></button>
              )}
              <button type="button" className="btn btn-sm btn-outline-danger border-0" aria-label={`Hapus ${p.title}`} onClick={() => setTarget(p)}><FiTrash2 /></button>
            </div>
          </li>
        ))}
      </AnimatedList>
      {target && (
        <ConfirmDialog
          title="Hapus proyek?"
          message={`"${target.title || "Proyek tanpa judul"}" akan dihapus${target.status === "published" ? " dan dihilangkan dari situs publik" : ""}. Kamu bisa mengurungkannya sesaat setelahnya.`}
          isPending={isPending}
          onConfirm={confirmDelete}
          onCancel={() => setTarget(null)}
        />
      )}
    </>
  );
}
