"use client";

import Link from "next/link";
import MeCrumbs from "@/components/me/MeCrumbs";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FiArchive, FiCheck, FiCircle, FiExternalLink, FiGlobe, FiLoader, FiAlertCircle, FiRotateCw, FiTrash2 } from "react-icons/fi";
import { useRouter } from "next/navigation";
import { deleteArticle, restoreArticle, saveArticle, setArticleStatus } from "@/features/content/article-actions";
import { countWords, docToPlainText, readingMinutes, slugify } from "@/features/content/richtext";
import { useAutosave, type SaveStatus } from "@/hooks/useAutosave";
import UploadDropzone from "@/components/me/media/UploadDropzone";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import RichTextRenderer from "@/components/shared/RichTextRenderer";
import { useToast } from "@/components/shared/ToastProvider";
import ArticleStatusBadge from "./ArticleStatusBadge";
import RichEditor from "./RichEditor";
import LangTabs, { trValue, type EditLang } from "@/components/me/LangTabs";
import { coverage, pickDoc, pickText } from "@/features/content/translations";
import TagInput from "./TagInput";
import type { RichDoc } from "@/db/schema/content";
import type { ArticleDetail } from "@/server/services/article-service";
import NumberFlow from "@number-flow/react";

export function SaveIndicator({ status, error, onRetry, savedAt }: { status: SaveStatus; error: string | null; onRetry?: () => void; savedAt?: Date | null }) {
  if (status === "error") {
    return (
      <span className="text-danger small d-inline-flex align-items-center gap-1" role="status">
        <FiAlertCircle /> Belum tersimpan: {error}
        {onRetry && (
          <button type="button" className="btn btn-link btn-sm p-0 ms-1 d-inline-flex align-items-center gap-1" onClick={onRetry}>
            <FiRotateCw /> Coba lagi
          </button>
        )}
      </span>
    );
  }
  if (status === "saving") {
    return (
      <span className="text-muted small d-inline-flex align-items-center gap-1" role="status">
        <FiLoader /> Saving…
      </span>
    );
  }
  if (status === "dirty") return <span className="text-muted small" role="status">Perubahan belum disimpan</span>;
  const at = savedAt ? ` pukul ${savedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "";
  if (status === "saved") {
    return (
      <span className="text-success small d-inline-flex align-items-center gap-1" role="status">
        <FiCheck /> Tersimpan{at}
      </span>
    );
  }
  return <span className="text-muted small" role="status">Semua perubahan tersimpan</span>;
}

const isHttpUrl = (v: string) => /^https?:\/\/\S+$/i.test(v);

/** The opening of the text, cut at a sentence (or word) boundary: a starting point for the excerpt. */
function openingExcerpt(plain: string, max = 200) {
  const text = plain.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = cut.lastIndexOf(". ");
  return sentence > 80 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

export default function ArticleEditor({ article, tagSuggestions }: { article: ArticleDetail; tagSuggestions: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(article.title);
  const [slug, setSlug] = useState(article.slug);
  const [savedSlug, setSavedSlug] = useState(article.slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(!article.slug.startsWith("draft-"));
  const [excerpt, setExcerpt] = useState(article.excerpt ?? "");
  const [coverUrl, setCoverUrl] = useState(article.coverUrl ?? "");
  const [tags, setTags] = useState(article.tags);
  const [doc, setDoc] = useState<RichDoc>(article.content);
  const [status, setStatus] = useState(article.status);
  const [preview, setPreview] = useState(false);
  // Indonesian version (shown on /id; empty fields fall back to the English).
  const [lang, setLang] = useState<EditLang>("en");
  const [idTitle, setIdTitle] = useState(trValue(article.translations.id?.title));
  const [idExcerpt, setIdExcerpt] = useState(trValue(article.translations.id?.excerpt));
  const [idDoc, setIdDoc] = useState<RichDoc>(article.translations.id?.content ?? { type: "doc", content: [] });
  const idCoverage = coverage({ id: { title: idTitle, excerpt: idExcerpt, content: idDoc } }, ["title", "excerpt", "content"]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // A half-typed cover URL must not block saving the article: keep sending the last valid one.
  const cover = coverUrl.trim();
  const coverValid = cover === "" || isHttpUrl(cover);
  const lastValidCover = useRef(article.coverUrl ?? "");
  if (coverValid) lastValidCover.current = cover;

  const payload = useMemo(
    () => ({ id: article.id, title, slug, slugAuto: !slugTouched, excerpt, coverUrl: lastValidCover.current, tags, content: doc, translations: { id: { title: idTitle, excerpt: idExcerpt, content: idDoc } } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lastValidCover follows `cover`
    [article.id, title, slug, slugTouched, excerpt, cover, tags, doc, idTitle, idExcerpt, idDoc]
  );
  const { status: saveStatus, error, flush, savedAt } = useAutosave(payload, async (p) => {
    const result = await saveArticle(p);
    if (!result.ok) return result.error;
    const sent = slugify(p.slug);
    // The server numbered a clashing automatic slug ("my-post-2"); show it, unless the title moved on.
    if (result.data.slug !== sent) setSlug((current) => (slugify(current) === sent ? result.data.slug : current));
    setSavedSlug(result.data.slug);
    setSlugError(result.data.slugError);
    return null;
  });

  const plain = useMemo(() => docToPlainText(doc), [doc]);
  const words = countWords(plain);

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

  const checklist = [
    { label: "Judul", done: !!title.trim(), required: true },
    { label: "Isi tulisan", done: words > 0, required: true },
    { label: "Ringkasan untuk daftar dan hasil pencarian", done: !!excerpt.trim(), required: false },
    { label: "Gambar sampul", done: !!cover && coverValid, required: false },
  ];
  const ready = checklist.every((c) => c.done || !c.required);

  const changeStatus = (next: "draft" | "published" | "archived") =>
    startTransition(async () => {
      // persist first so the published version is exactly what is on screen
      const problem = await flush();
      if (problem) return toast.error(`Tidak bisa menyimpan dulu: ${problem}`);
      const result = await setArticleStatus({ id: article.id, status: next });
      if (!result.ok) return toast.error(result.error);
      setStatus(result.data.status);
      setSavedSlug(result.data.slug);
      setSlugTouched(true);
      toast.success(next === "published" ? "Terbit — sekarang tayang di situsmu" : next === "archived" ? "Artikel diarsipkan" : "Dikembalikan ke draf");
    });

  const remove = () =>
    startTransition(async () => {
      await flush();
      const result = await deleteArticle(article.id);
      setConfirmDelete(false);
      if (!result.ok) return toast.error(result.error);
      const snapshot = result.data;
      toast.success("Artikel dihapus", {
        action: { label: "Urungkan", onClick: () => void restoreArticle(snapshot).then((r) => (r.ok ? toast.success("Artikel dipulihkan") : toast.error(r.error))) },
      });
      router.push("/me/articles");
    });

  return (
    <>
      <h1 className="visually-hidden">Ubah artikel: {title.trim() || "Tanpa judul"}</h1>
      <div className="art-topbar d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <MeCrumbs trail={[{ href: "/me/articles", label: "Artikel" }]} current={title.trim() || "Tanpa judul"} />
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
        <div className="col-lg-8">
          {preview ? (
            <article className="card rounded shadow-sm art-preview" aria-label="Pratinjau">
              <div className="card-body p-4 p-md-5">
                <p className="text-muted small mb-2">
                  {status === "published" && article.publishedAt
                    ? new Date(article.publishedAt).toLocaleDateString("id-ID", { month: "short", day: "numeric", year: "numeric" })
                    : "Belum terbit"}
                  {" · "}
                  {readingMinutes(words)} menit baca
                </p>
                <h1 className="article-title mb-3">{pickText(lang, title, idTitle).trim() || "Tanpa judul"}</h1>
                {pickText(lang, excerpt, idExcerpt).trim() && <p className="lead text-muted">{pickText(lang, excerpt, idExcerpt)}</p>}
                {cover && coverValid && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" className="img-fluid rounded my-4 w-100" />
                )}
                <div className="reading-col mx-0">
                  {words === 0 ? <p className="text-muted">Belum ada yang bisa dipratinjau.</p> : <RichTextRenderer doc={pickDoc(lang, doc, idDoc)} />}
                </div>
                {tags.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mt-4">
                    {tags.map((tag) => (
                      <span className="task-tag" key={tag}>#{tag.toLowerCase()}</span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ) : (
            <>
              <LangTabs value={lang} onChange={setLang} done={idCoverage.done} total={idCoverage.total} />
              {lang === "en" ? (
                <input
                  className="form-control form-control-lg fw-semibold mb-3 art-title-input"
                  placeholder="Judul artikel"
                  aria-label="Judul artikel"
                  maxLength={160}
                  value={title}
                  onChange={(e) => onTitle(e.target.value)}
                />
              ) : (
                <>
                  <input lang="id" className="form-control form-control-lg fw-semibold mb-3 art-title-input" placeholder={title || "Judul artikel"} aria-label="Judul dalam bahasa Indonesia" maxLength={160} value={idTitle} onChange={(e) => setIdTitle(e.target.value)} />
                  <label className="form-label small mb-1" htmlFor="article-excerpt-id">Ringkasan (Indonesia)</label>
                  <textarea id="article-excerpt-id" lang="id" className="form-control mb-3" rows={2} maxLength={400} placeholder={excerpt} value={idExcerpt} onChange={(e) => setIdExcerpt(e.target.value)} />
                </>
              )}
            </>
          )}
          {/* Kept mounted while previewing and while the other language is shown: unmounting an editor lost its content and undo history. */}
          <div className={preview || lang !== "en" ? "d-none" : undefined}>
            <RichEditor initial={article.content} onChange={setDoc} placeholder="Ceritakan kisahmu…" minHeight={420} />
          </div>
          <div className={preview || lang !== "id" ? "d-none" : undefined} lang="id">
            <RichEditor initial={article.translations.id?.content ?? { type: "doc", content: [] }} onChange={setIdDoc} placeholder="Kosongkan untuk menampilkan artikel bahasa Inggris di /id…" minHeight={420} />
          </div>
          <p className="text-muted small mt-2 mb-0">
            <NumberFlow value={words} /> kata · {readingMinutes(words)} menit baca
          </p>
        </div>

        <div className="col-lg-4">
          <div className="card rounded shadow-sm mb-3">
            <div className="card-header flex-wrap">
              <h6 className="card-title">Penerbitan</h6>
              <ArticleStatusBadge status={status} />
            </div>
            <div className="card-body">
              {status !== "published" && (
                <ul className="list-unstyled small mb-3 art-checklist" aria-label="Sebelum terbit">
                  {checklist.map((c) => (
                    <li key={c.label} className={c.done ? "is-done" : undefined}>
                      {c.done ? <FiCheck aria-hidden /> : <FiCircle aria-hidden />}
                      <span>
                        {c.label}
                        {!c.required && <span className="text-muted"> (opsional)</span>}
                      </span>
                      <span className="visually-hidden">{c.done ? "selesai" : "perlu dilengkapi"}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="d-grid gap-2">
                {status !== "published" ? (
                  <button
                    type="button"
                    className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-1"
                    disabled={isPending || !ready}
                    title={ready ? undefined : "Tambahkan judul dan isi tulisan dulu"}
                    onClick={() => changeStatus("published")}
                  >
                    <FiGlobe /> Terbitkan
                  </button>
                ) : (
                  <>
                    <Link href={`/articles/${savedSlug}`} target="_blank" className="btn btn-outline-primary d-inline-flex align-items-center justify-content-center gap-1">
                      <FiExternalLink /> Lihat di situs
                    </Link>
                    <button type="button" className="btn btn-outline-secondary" disabled={isPending} onClick={() => changeStatus("draft")}>
                      Batalkan terbit (kembali ke draf)
                    </button>
                  </>
                )}
                {status !== "archived" && (
                  <button type="button" className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center justify-content-center gap-1" disabled={isPending} onClick={() => changeStatus("archived")}>
                    <FiArchive /> Arsipkan
                  </button>
                )}
                <button type="button" className="btn btn-outline-danger btn-sm d-inline-flex align-items-center justify-content-center gap-1" disabled={isPending} onClick={() => setConfirmDelete(true)}>
                  <FiTrash2 /> Hapus
                </button>
              </div>
              {status === "published" && <p className="text-muted small mt-3 mb-0">Perubahanmu langsung terbit begitu tersimpan.</p>}
            </div>
          </div>

          <div className="card rounded shadow-sm">
            <div className="card-header">
              <h6 className="card-title">Detail</h6>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label small mb-1" htmlFor="article-slug">Slug URL</label>
                <div className="input-group input-group-sm has-validation">
                  <span className="input-group-text">/articles/</span>
                  <input
                    id="article-slug"
                    className={`form-control${slugError ? " is-invalid" : ""}`}
                    maxLength={120}
                    value={slug}
                    aria-describedby="article-slug-help"
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    onBlur={() => setSlug(slugify(slug))}
                  />
                  {slugError && <div className="invalid-feedback">{slugError}. Artikel tetap memakai /articles/{savedSlug} sampai kamu memilih yang lain.</div>}
                </div>
                <div id="article-slug-help" className="form-text">
                  {slugTouched ? (
                    <>
                      {status === "published" ? "Mengubahnya akan mengubah link publik. " : ""}
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 align-baseline"
                        disabled={!title.trim()}
                        onClick={() => {
                          setSlugTouched(false);
                          setSlug(slugify(title));
                        }}
                      >
                        Ikuti judul
                      </button>
                    </>
                  ) : (
                    "Mengikuti judul sampai kamu mengubahnya."
                  )}
                </div>
              </div>
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-baseline">
                  <label className="form-label small mb-1" htmlFor="article-excerpt">Ringkasan</label>
                  {!excerpt.trim() && words > 0 && (
                    <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setExcerpt(openingExcerpt(plain))}>
                      Pakai pembuka
                    </button>
                  )}
                </div>
                <textarea id="article-excerpt" className="form-control" rows={3} maxLength={400} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="Ringkasan singkat di daftar artikel dan hasil pencarian" />
                <div className={`form-text${excerpt.length > 300 ? " text-warning" : ""}`}>{excerpt.length}/400</div>
              </div>
              <div className="mb-3">
                <label className="form-label small mb-1" htmlFor="article-cover">Gambar sampul</label>
                {cover && coverValid ? (
                  <div className="mb-2 art-cover">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt="Pratinjau sampul" className="img-fluid rounded" />
                    <button type="button" className="btn btn-sm btn-link text-danger px-0" onClick={() => setCoverUrl("")}>Hapus sampul</button>
                  </div>
                ) : (
                  <UploadDropzone purpose="cover" accept="image" compact label="Unggah gambar sampul" onUploaded={(m) => m.url && setCoverUrl(m.url)} />
                )}
                <input
                  id="article-cover"
                  className={`form-control form-control-sm mt-2${coverValid ? "" : " is-invalid"}`}
                  placeholder="…atau tempel URL gambar"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                />
                {!coverValid && <div className="invalid-feedback">Pakai link lengkap yang diawali https://. Bagian artikel lainnya tetap tersimpan.</div>}
              </div>
              <TagInput tags={tags} onChange={setTags} suggestions={tagSuggestions} />
            </div>
          </div>
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Hapus artikel?"
          message={status === "published" ? "Akan dihapus dari situs publik. Kamu bisa mengurungkannya sesaat setelahnya." : "Kamu bisa mengurungkannya sesaat setelahnya."}
          isPending={isPending}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
