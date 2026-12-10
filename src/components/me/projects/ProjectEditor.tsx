"use client";

import Link from "next/link";
import MeCrumbs from "@/components/me/MeCrumbs";
import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiArchive, FiExternalLink, FiGlobe, FiPlus, FiTrash2, FiX } from "react-icons/fi";
import { deleteProject, restoreProject, saveProject, setProjectFeatured, setProjectStatus } from "@/features/projects/actions";
import { EMPTY_DOC, docToPlainText, slugify } from "@/features/content/richtext";
import { coverage, pickDoc, pickText } from "@/features/content/translations";
import LangTabs, { trValue, type EditLang } from "@/components/me/LangTabs";
import { projectPeriod } from "@/features/projects/format";
import { useAutosave } from "@/hooks/useAutosave";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import RichTextRenderer from "@/components/shared/RichTextRenderer";
import { useToast } from "@/components/shared/ToastProvider";
import ArticleStatusBadge from "@/components/me/content/ArticleStatusBadge";
import { SaveIndicator } from "@/components/me/content/ArticleEditor";
import RichEditor from "@/components/me/content/RichEditor";
import TagInput from "@/components/me/content/TagInput";
import GalleryEditor, { type GalleryEntry } from "./GalleryEditor";
import type { RichDoc } from "@/db/schema/content";
import type { ProjectDetail } from "@/server/services/project-service";

const monthValue = (d: string | null) => (d ? d.slice(0, 7) : "");
const monthToDate = (m: string) => (m ? `${m}-01` : "");

interface LinkRow {
  label: string;
  url: string;
}

export default function ProjectEditor({ project, categorySuggestions, techSuggestions }: { project: ProjectDetail; categorySuggestions: string[]; techSuggestions: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(project.title);
  const [slug, setSlug] = useState(project.slug);
  const [slugTouched, setSlugTouched] = useState(!project.slug.startsWith("draft-"));
  const [savedSlug, setSavedSlug] = useState(project.slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [summary, setSummary] = useState(project.summary ?? "");
  const [outcome, setOutcome] = useState(project.outcome ?? "");
  const [category, setCategory] = useState(project.category ?? "");
  const [client, setClient] = useState(project.client ?? "");
  const [role, setRole] = useState(project.role ?? "");
  const [location, setLocation] = useState(project.location ?? "");
  const [start, setStart] = useState(monthValue(project.startDate));
  const [end, setEnd] = useState(monthValue(project.endDate));
  const [technologies, setTechnologies] = useState(project.technologies);
  const [doc, setDoc] = useState<RichDoc>(project.content);
  const [gallery, setGallery] = useState<GalleryEntry[]>(project.gallery.map((g) => ({ mediaId: g.mediaId, url: g.url, caption: g.caption ?? "" })));
  const [coverMediaId, setCoverMediaId] = useState<string | null>(project.coverMediaId);
  const [links, setLinks] = useState<LinkRow[]>(project.links);
  const [status, setStatus] = useState(project.status);
  const [featured, setFeatured] = useState(project.featured);
  const [preview, setPreview] = useState(false);
  // Indonesian versions (shown on /id; empty fields fall back to the English).
  const [lang, setLang] = useState<EditLang>("en");
  const [idTitle, setIdTitle] = useState(trValue(project.translations.id?.title));
  const [idSummary, setIdSummary] = useState(trValue(project.translations.id?.summary));
  const [idOutcome, setIdOutcome] = useState(trValue(project.translations.id?.outcome));
  const [idDoc, setIdDoc] = useState<RichDoc>(project.translations.id?.content ?? EMPTY_DOC);
  const idCoverage = coverage({ id: { title: idTitle, summary: idSummary, outcome: idOutcome, content: idDoc } }, ["title", "summary", "outcome", "content"]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const period = useMemo(() => projectPeriod(monthToDate(start) || null, monthToDate(end) || null), [start, end]);
  const shownDoc = pickDoc(lang, doc, idDoc);
  const hasStory = useMemo(() => docToPlainText(shownDoc).trim().length > 0, [shownDoc]);

  const payload = useMemo(
    () => ({
      id: project.id,
      title,
      slug,
      slugAuto: !slugTouched,
      summary,
      outcome,
      category,
      client,
      role,
      location,
      startDate: monthToDate(start),
      endDate: monthToDate(end),
      technologies,
      content: doc,
      coverMediaId: coverMediaId && gallery.some((g) => g.mediaId === coverMediaId) ? coverMediaId : null,
      gallery: gallery.map((g) => ({ mediaId: g.mediaId, caption: g.caption })),
      // half-filled rows are kept on screen but not sent until both fields are filled
      links: links
        .filter((l) => l.label.trim() && l.url.trim())
        // "github.com/me/x" is what people type; without a scheme the whole project used to stop saving.
        .map((l) => ({ label: l.label, url: /^https?:\/\//i.test(l.url.trim()) ? l.url.trim() : `https://${l.url.trim()}` })),
      translations: { id: { title: idTitle, summary: idSummary, outcome: idOutcome, content: idDoc } },
    }),
    [project.id, title, slug, slugTouched, summary, outcome, category, client, role, location, start, end, technologies, doc, coverMediaId, gallery, links, idTitle, idSummary, idOutcome, idDoc]
  );
  const { status: saveStatus, error, flush, savedAt } = useAutosave(payload, async (p) => {
    const result = await saveProject(p);
    if (!result.ok) return result.error;
    const sent = slugify(p.slug);
    // The server numbered a clashing automatic slug; show it, unless the title moved on meanwhile.
    if (result.data.slug !== sent) setSlug((current) => (slugify(current) === sent ? result.data.slug : current));
    setSavedSlug(result.data.slug);
    setSlugError(result.data.slugError);
    return null;
  });

  // Ctrl/Cmd+S saves now instead of opening the browser's "Save page" dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flush]);

  const onTitle = (value: string) => {
    setTitle(value);
    if (!slugTouched) setSlug(value.trim() ? slugify(value) : slug);
  };

  const changeStatus = (next: "draft" | "published" | "archived") =>
    startTransition(async () => {
      // persist first (waiting for any autosave in flight) so the published version is what is on screen
      const problem = await flush();
      if (problem) return toast.error(`Tidak bisa menyimpan dulu: ${problem}`);
      const result = await setProjectStatus({ id: project.id, status: next });
      if (!result.ok) return toast.error(result.error);
      setStatus(result.data.status);
      setSavedSlug(result.data.slug);
      setSlugTouched(true);
      toast.success(next === "published" ? "Terbit — sekarang tayang di situsmu" : next === "archived" ? "Proyek diarsipkan" : "Dikembalikan ke draf");
    });

  const toggleFeatured = () =>
    startTransition(async () => {
      const result = await setProjectFeatured({ id: project.id, featured: !featured });
      if (!result.ok) return toast.error(result.error);
      setFeatured(result.data.featured);
      toast.success(result.data.featured ? "Ditampilkan di beranda" : "Dihapus dari unggulan");
    });

  const remove = () =>
    startTransition(async () => {
      await flush();
      const result = await deleteProject(project.id);
      setConfirmDelete(false);
      if (!result.ok) return toast.error(result.error);
      const snapshot = result.data;
      toast.success("Proyek dihapus", { action: { label: "Urungkan", onClick: () => void restoreProject(snapshot).then((r) => (r.ok ? toast.success("Proyek dipulihkan") : toast.error(r.error))) } });
      router.push("/me/projects");
    });

  const field = (id: string, label: string, value: string, set: (v: string) => void, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="col-md-6">
      <label className="form-label small mb-1" htmlFor={id}>{label}</label>
      <input id={id} className="form-control form-control-sm" value={value} onChange={(e) => set(e.target.value)} {...props} />
    </div>
  );

  return (
    <>
      <h1 className="visually-hidden">Ubah proyek: {title.trim() || "Proyek tanpa judul"}</h1>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <MeCrumbs trail={[{ href: "/me/projects", label: "Proyek" }]} current={title.trim() || "Proyek tanpa judul"} />
        <div className="d-flex align-items-center gap-3">
          <span title="Ctrl+S langsung menyimpan">
            <SaveIndicator status={saveStatus} error={error} savedAt={savedAt} onRetry={() => void flush()} />
          </span>
          <div className="btn-group btn-group-sm" role="group" aria-label="Mode editor">
            <button type="button" className={`btn ${!preview ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={!preview} onClick={() => setPreview(false)}>Tulis</button>
            <button type="button" className={`btn ${preview ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={preview} onClick={() => setPreview(true)}>Pratinjau</button>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className={preview ? "col-12" : "col-lg-8"}>
          {preview ? (
            <article className="card rounded shadow-sm">
              <div className="card-body">
                <header className="text-center mb-4">
                  <h2 className="h3 mb-3">{pickText(lang, title, idTitle) || "Proyek tanpa judul"}</h2>
                  {pickText(lang, summary, idSummary).trim() && <p className="text-muted mx-auto mb-2" style={{ maxWidth: 640 }}>{pickText(lang, summary, idSummary)}</p>}
                  {period && <p className="text-muted small mb-0">{period}</p>}
                </header>
                <div className="row">
                  <div className="col-lg-8 col-md-7">
                    {gallery.length > 0 ? (
                      gallery.map((image, index) => (
                        <figure className={index > 0 ? "mt-4 mb-0" : "mb-0"} key={image.mediaId}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={image.url} loading={index === 0 ? "eager" : "lazy"} decoding="async" className="img-fluid rounded shadow" alt={image.caption || `${title || "Proyek"} — gambar ${index + 1}`} />
                          {image.caption && <figcaption className="text-muted small mt-2">{image.caption}</figcaption>}
                        </figure>
                      ))
                    ) : (
                      <p className="text-muted small">Belum ada gambar proyek.</p>
                    )}
                    {hasStory ? (
                      <section className="mt-4 pt-2">
                        <h3 className="h5 mb-3">Tentang proyek ini</h3>
                        <RichTextRenderer doc={shownDoc} />
                      </section>
                    ) : (
                      <p className="text-muted">Belum ada isi studi kasus.</p>
                    )}
                  </div>
                  <aside className="col-lg-4 col-md-5 mt-4 mt-md-0">
                    <div className="widget">
                      <h3 className="h6 widget-title font-weight-bold pt-2 pb-2 bg-light rounded text-center">Detail proyek</h3>
                      <dl className="row mb-0 mt-4">
                        {[
                          ...(client.trim() ? [{ label: "Klien", value: client.trim() }] : []),
                          ...(role.trim() ? [{ label: "Posisi", value: role.trim() }] : []),
                          ...(category.trim() ? [{ label: "Kategori", value: category.trim() }] : []),
                          ...(period ? [{ label: "Tanggal", value: period }] : []),
                          ...(location.trim() ? [{ label: "Lokasi", value: location.trim() }] : []),
                          ...(technologies.length ? [{ label: "Teknologi", value: technologies.join(", ") }] : []),
                        ].map((row) => (
                          <Fragment key={row.label}>
                            <dt className="col-md-4 fw-medium col-5">{row.label} :</dt>
                            <dd className="col-md-8 col-7 text-muted">{row.value}</dd>
                          </Fragment>
                        ))}
                        {links.filter((link) => link.label.trim() && link.url.trim()).map((link, index) => {
                          const href = /^https?:\/\//i.test(link.url.trim()) ? link.url.trim() : null;
                          return (
                            <Fragment key={`${link.label}-${index}`}>
                              <dt className="col-md-4 fw-medium col-5">{link.label.trim()} :</dt>
                              <dd className="col-md-8 col-7 text-muted">
                                {href ? <a href={href} target="_blank" rel="noopener noreferrer">{href.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a> : link.url.trim()}
                              </dd>
                            </Fragment>
                          );
                        })}
                      </dl>
                    </div>
                    {technologies.length > 0 && (
                      <div className="widget mt-4 pt-2 text-center">
                        <h3 className="h6 widget-title font-weight-bold pt-2 pb-2 bg-light rounded">Dibuat dengan</h3>
                        <div className="tagcloud text-center mt-4">
                          {technologies.map((technology) => <span className="badge bg-soft-primary text-primary m-1" key={technology}>{technology}</span>)}
                        </div>
                      </div>
                    )}
                  </aside>
                </div>
              </div>
            </article>
          ) : null}
          {/* Kept mounted while previewing: unmounting it lost the case study and its undo history. */}
          <div className={preview ? "d-none" : undefined}>
              <LangTabs value={lang} onChange={setLang} done={idCoverage.done} total={idCoverage.total} />
              {/* Both languages stay mounted, like the preview: unmounting an editor loses its undo history. */}
              <div className={lang === "id" ? undefined : "d-none"} lang="id">
                <input className="form-control form-control-lg fw-semibold mb-3" placeholder={title || "Judul proyek"} aria-label="Judul dalam bahasa Indonesia" maxLength={120} value={idTitle} onChange={(e) => setIdTitle(e.target.value)} />
                <div className="card rounded shadow-sm mb-3">
                  <div className="card-body">
                    <label className="form-label small mb-1" htmlFor="p-summary-id">Ringkasan singkat (Indonesia)</label>
                    <textarea id="p-summary-id" className="form-control" rows={2} maxLength={300} placeholder={summary} value={idSummary} onChange={(e) => setIdSummary(e.target.value)} />
                    <div className="form-text">{idSummary.length}/300</div>
                    <label className="form-label small mb-1 mt-3" htmlFor="p-outcome-id">Hasil (Indonesia)</label>
                    <input id="p-outcome-id" className="form-control form-control-sm" maxLength={140} placeholder={outcome} value={idOutcome} onChange={(e) => setIdOutcome(e.target.value)} />
                  </div>
                </div>
                <div className="card rounded shadow-sm mb-3">
                  <div className="card-header">
                    <h6 className="card-title">Studi kasus (Indonesia)</h6>
                  </div>
                  <div className="card-body">
                    <p className="text-muted small">Kosongkan untuk menampilkan studi kasus bahasa Inggris di /id.</p>
                    <RichEditor initial={project.translations.id?.content ?? EMPTY_DOC} onChange={setIdDoc} placeholder="Apa masalahnya, dan bagaimana Anda menyelesaikannya?" minHeight={320} />
                  </div>
                </div>
                <p className="text-muted small">Gambar, tautan, tanggal, dan teknologi sama di kedua bahasa.</p>
              </div>
              <div className={lang === "en" ? undefined : "d-none"}>
              <input className="form-control form-control-lg fw-semibold mb-3" placeholder="Judul proyek" aria-label="Judul proyek" maxLength={120} value={title} onChange={(e) => onTitle(e.target.value)} />

              <div className="card rounded shadow-sm mb-3">
                <div className="card-body">
                  <label className="form-label small mb-1" htmlFor="p-summary">Ringkasan singkat</label>
                  <textarea id="p-summary" className="form-control" rows={2} maxLength={300} placeholder="Satu atau dua kalimat yang tampil di kartu dan CV" value={summary} onChange={(e) => setSummary(e.target.value)} />
                  <div className="form-text">{summary.length}/300</div>
                </div>
              </div>

              <div className="card rounded shadow-sm mb-3">
                <div className="card-header">
                  <h6 className="card-title">Studi kasus</h6>
                </div>
                <div className="card-body">
                  <p className="text-muted small">Jelaskan masalah, pendekatan, arsitektur, dan hasilnya. Judul, daftar, blok kode, dan gambar bisa dipakai.</p>
                  <RichEditor initial={project.content} onChange={setDoc} placeholder="Apa masalahnya, dan bagaimana kamu menyelesaikannya?" minHeight={320} />
                </div>
              </div>

              <div className="card rounded shadow-sm">
                <div className="card-header">
                  <h6 className="card-title">Gambar</h6>
                </div>
                <div className="card-body">
                  <GalleryEditor items={gallery} coverMediaId={coverMediaId} onChange={setGallery} onCoverChange={setCoverMediaId} />
                </div>
              </div>
              </div>
          </div>
        </div>

        {!preview && <div className="col-lg-4">
          <div className="card rounded shadow-sm mb-3">
            <div className="card-header flex-wrap">
              <h6 className="card-title">Penerbitan</h6>
              <ArticleStatusBadge status={status} />
            </div>
            <div className="card-body">
              <div className="d-grid gap-2">
                {status !== "published" ? (
                  <button type="button" className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-1" disabled={isPending} onClick={() => changeStatus("published")}>
                    <FiGlobe /> Terbitkan
                  </button>
                ) : (
                  <>
                    <Link href={`/projects/${savedSlug}`} target="_blank" className="btn btn-outline-primary d-inline-flex align-items-center justify-content-center gap-1">
                      <FiExternalLink /> Lihat di situs
                    </Link>
                    <button type="button" className="btn btn-outline-secondary" disabled={isPending} onClick={() => changeStatus("draft")}>Batalkan terbit (kembali ke draf)</button>
                  </>
                )}
                <button type="button" className={`btn btn-sm ${featured ? "btn-warning" : "btn-outline-secondary"}`} aria-pressed={featured} disabled={isPending} onClick={toggleFeatured}>
                  {featured ? "★ Tampil di beranda" : "☆ Tampilkan di beranda"}
                </button>
                {status !== "archived" && (
                  <button type="button" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center justify-content-center gap-1" disabled={isPending} onClick={() => changeStatus("archived")}>
                    <FiArchive /> Arsipkan
                  </button>
                )}
                <button type="button" className="btn btn-outline-danger btn-sm d-inline-flex align-items-center justify-content-center gap-1" onClick={() => setConfirmDelete(true)}>
                  <FiTrash2 /> Hapus
                </button>
              </div>
              {status === "published" && <p className="text-muted small mt-3 mb-0">Perubahan langsung terbit begitu tersimpan.</p>}
            </div>
          </div>

          <div className="card rounded shadow-sm mb-3">
            <div className="card-header">
              <h6 className="card-title">Detail</h6>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label small mb-1" htmlFor="p-slug">Slug URL</label>
                <div className="input-group input-group-sm has-validation">
                  <span className="input-group-text">/projects/</span>
                  <input id="p-slug" className={`form-control${slugError ? " is-invalid" : ""}`} maxLength={120} value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} onBlur={() => setSlug(slugify(slug))} />
                  {slugError && <div className="invalid-feedback">{slugError}. Proyek tetap memakai /projects/{savedSlug} sampai kamu memilih yang lain.</div>}
                </div>
                {status === "published" && <div className="form-text">Mengubah slug proyek yang sudah terbit akan mengubah link publiknya.</div>}
              </div>
              <div className="mb-3">
                <label className="form-label small mb-1" htmlFor="p-outcome">Hasil</label>
                <input id="p-outcome" className="form-control form-control-sm" maxLength={140} placeholder="mis. galat median 7% · 40 koperasi" value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-describedby="p-outcome-help" />
                <div id="p-outcome-help" className="form-text">Satu baris hasil terukur. Tampil di kartu proyek dan beranda.</div>
              </div>
              <div className="row g-2 mb-3">
                <div className="col-12">
                  <label className="form-label small mb-1" htmlFor="p-category">Kategori</label>
                  <input id="p-category" list="p-category-list" className="form-control form-control-sm" maxLength={40} placeholder="mis. Aplikasi web" value={category} onChange={(e) => setCategory(e.target.value)} />
                  <datalist id="p-category-list">{categorySuggestions.map((c) => (<option key={c} value={c} />))}</datalist>
                </div>
                {field("p-client", "Klien / perusahaan", client, setClient, { maxLength: 100 })}
                {field("p-role", "Peranmu", role, setRole, { maxLength: 100 })}
                {field("p-location", "Lokasi", location, setLocation, { maxLength: 80 })}
                <div className="col-md-6" />
                <div className="col-6">
                  <label className="form-label small mb-1" htmlFor="p-start">Mulai</label>
                  <input id="p-start" type="month" className="form-control form-control-sm" value={start} onChange={(e) => setStart(e.target.value)} />
                </div>
                <div className="col-6">
                  <label className="form-label small mb-1" htmlFor="p-end">Selesai</label>
                  <input id="p-end" type="month" className="form-control form-control-sm" value={end} min={start || undefined} disabled={!start} onChange={(e) => setEnd(e.target.value)} />
                  <div className="form-text">{start && !end ? "Berjalan" : " "}</div>
                </div>
              </div>
              <TagInput tags={technologies} onChange={setTechnologies} suggestions={techSuggestions} max={15} label="Teknologi" />
            </div>
          </div>

          <div className="card rounded shadow-sm">
            <div className="card-header flex-wrap">
              <h6 className="card-title">Tautan</h6>
              <button type="button" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" disabled={links.length >= 8} onClick={() => setLinks([...links, { label: "", url: "" }])}>
                <FiPlus /> Tambah
              </button>
            </div>
            <div className="card-body">
              {links.length === 0 && <p className="text-muted small mb-0">Demo, kode sumber, studi kasus, video… (hanya http/https)</p>}
              {links.map((l, i) => (
                <div className="d-flex gap-1 mb-2" key={i}>
                  <input className="form-control form-control-sm" style={{ width: 90 }} placeholder="Label" aria-label={`Label tautan ${i + 1}`} maxLength={40} value={l.label} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} />
                  <input className="form-control form-control-sm" placeholder="https://" aria-label={`URL tautan ${i + 1}`} maxLength={500} value={l.url} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))} />
                  <button type="button" className="btn btn-sm border-0 text-danger" aria-label={`Hapus tautan ${i + 1}`} onClick={() => setLinks(links.filter((_, k) => k !== i))}><FiX /></button>
                </div>
              ))}
            </div>
          </div>
        </div>}
      </div>

      {confirmDelete && (
        <ConfirmDialog title="Hapus proyek?" message={status === "published" ? "Akan dihapus dari situs publik. Kamu bisa mengurungkannya sesaat setelahnya." : "Kamu bisa mengurungkannya sesaat setelahnya."} isPending={isPending} onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      )}
    </>
  );
}
