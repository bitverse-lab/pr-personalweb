"use client";

import Link from "next/link";
import MeCrumbs from "@/components/me/MeCrumbs";
import { useEffect, useRef, useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import { FiChevronLeft, FiChevronRight, FiMessageCircle, FiTrash2 } from "react-icons/fi";
import type { Editor } from "@tiptap/react";
import { deleteJournalEntry, restoreJournalEntry, saveJournalEntry } from "@/features/content/journal-actions";
import { PROMPTS, promptForDate } from "@/features/content/journal-meta";
import { countWords, docToPlainText, readingMinutes } from "@/features/content/richtext";
import { useAutosave } from "@/hooks/useAutosave";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { useToast } from "@/components/shared/ToastProvider";
import { SaveIndicator } from "./ArticleEditor";
import MoodPicker from "./MoodPicker";
import RichEditor from "./RichEditor";
import TagInput from "./TagInput";
import type { RichDoc } from "@/db/schema/content";
import type { JournalEntryDto } from "@/server/services/journal-service";
import NumberFlow from "@number-flow/react";

const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default function JournalEditor({
  entry,
  prev,
  next,
  tagSuggestions,
}: {
  entry: JournalEntryDto;
  prev: { id: string; date: string } | null;
  next: { id: string; date: string } | null;
  tagSuggestions: string[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const editorRef = useRef<Editor | null>(null);

  const [title, setTitle] = useState(entry.title ?? "");
  const [mood, setMood] = useState<number | null>(entry.mood);
  const [tags, setTags] = useState(entry.tags);
  const [doc, setDoc] = useState<RichDoc>(entry.content);
  const [promptIndex, setPromptIndex] = useState(promptForDate(entry.date));
  const [showPrompt, setShowPrompt] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const payload = useMemo(() => ({ id: entry.id, title, mood, tags, content: doc }), [entry.id, title, mood, tags, doc]);
  const { status, error, flush, savedAt } = useAutosave(payload, async (p) => {
    const result = await saveJournalEntry(p);
    return result.ok ? null : result.error;
  });

  const words = useMemo(() => countWords(docToPlainText(doc)), [doc]);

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

  const insertPrompt = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor
      .chain()
      .focus("end")
      .insertContent([
        { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: PROMPTS[promptIndex] }] }] },
        { type: "paragraph" },
      ])
      .run();
    setShowPrompt(false);
  };

  const remove = () =>
    startTransition(async () => {
      await flush();
      const result = await deleteJournalEntry(entry.id);
      setConfirmDelete(false);
      if (!result.ok) return toast.error(result.error);
      const snapshot = result.data;
      toast.success("Catatan dihapus", {
        action: { label: "Urungkan", onClick: () => void restoreJournalEntry(snapshot).then((r) => (r.ok ? toast.success("Catatan dipulihkan") : toast.error(r.error))) },
      });
      router.push("/me/journal");
    });

  return (
    <>
      <h1 className="visually-hidden">Catatan jurnal untuk {longDate(entry.date)}</h1>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <MeCrumbs trail={[{ href: "/me/journal", label: "Jurnal" }]} current={longDate(entry.date)} />
        <div className="d-flex align-items-center gap-3">
          <span title="Ctrl+S langsung menyimpan">
            <SaveIndicator status={status} error={error} savedAt={savedAt} onRetry={() => void flush()} />
          </span>
          <div className="btn-group btn-group-sm">
            {prev ? (
              <Link href={`/me/journal/${prev.id}`} className="btn btn-outline-primary" aria-label={`Catatan sebelumnya, ${prev.date}`}>
                <FiChevronLeft />
              </Link>
            ) : (
              <button type="button" className="btn btn-outline-primary" disabled aria-label="Tidak ada catatan sebelumnya"><FiChevronLeft /></button>
            )}
            {next ? (
              <Link href={`/me/journal/${next.id}`} className="btn btn-outline-primary" aria-label={`Catatan berikutnya, ${next.date}`}>
                <FiChevronRight />
              </Link>
            ) : (
              <button type="button" className="btn btn-outline-primary" disabled aria-label="Tidak ada catatan berikutnya"><FiChevronRight /></button>
            )}
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="mb-2 text-muted">{longDate(entry.date)}</div>
          <input className="form-control form-control-lg fw-semibold mb-3" placeholder="Judul (opsional)" aria-label="Judul catatan" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />

          {showPrompt && (
            <div className="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fst-italic">{PROMPTS[promptIndex]}</span>
              <span className="d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setPromptIndex((i) => (i + 1) % PROMPTS.length)}>Lainnya</button>
                <button type="button" className="btn btn-sm btn-primary" onClick={insertPrompt}>Pakai pertanyaan ini</button>
              </span>
            </div>
          )}

          <RichEditor initial={entry.content} onChange={setDoc} onReady={(e) => (editorRef.current = e)} placeholder="Bagaimana harimu?" minHeight={380} />
          <p className="text-muted small mt-2 mb-0">
            <NumberFlow value={words} /> kata · {readingMinutes(words)} menit baca
          </p>
        </div>

        <div className="col-lg-4">
          <div className="card rounded shadow-sm mb-3">
            <div className="card-header">
              <h6 className="card-title">Bagaimana perasaanmu?</h6>
            </div>
            <div className="card-body">
              <MoodPicker value={mood} onChange={setMood} />
            </div>
          </div>
          <div className="card rounded shadow-sm mb-3">
            <div className="card-body">
              <TagInput tags={tags} onChange={setTags} suggestions={tagSuggestions} max={8} />
              <button type="button" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 mt-3" onClick={() => setShowPrompt((s) => !s)}>
                <FiMessageCircle /> {showPrompt ? "Sembunyikan pertanyaan" : "Butuh pertanyaan pemantik?"}
              </button>
            </div>
          </div>
          <button type="button" className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1" onClick={() => setConfirmDelete(true)}>
            <FiTrash2 /> Hapus catatan
          </button>
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog title="Hapus catatan ini?" message="Kamu bisa mengurungkannya sesaat setelahnya." isPending={isPending} onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      )}
    </>
  );
}
