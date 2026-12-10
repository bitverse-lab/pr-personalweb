"use client";

import { useMemo, useState, useTransition } from "react";
import { FiCornerUpLeft, FiInbox, FiMail, FiSearch, FiTrash2 } from "react-icons/fi";
import { deleteMessage, restoreMessage, setMessageRead, type InboxMessage } from "@/features/contact/actions";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import EmptyState from "@/components/shared/EmptyState";
import PaginationControls from "@/components/shared/PaginationControls";
import { useToast } from "@/components/shared/ToastProvider";
import { paginate } from "@/lib/pagination";
import AnimatedList from "@/components/shared/AnimatedList";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

// "just now", "3 h ago", "yesterday", "5 days ago", then the date; the exact time is in the tooltip.
function ago(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} jam lalu`;
  const days = Math.round(minutes / (60 * 24));
  if (days === 1) return "kemarin";
  if (days < 7) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { month: "short", day: "numeric" });
}

const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const PAGE_SIZE = 25;

export default function InboxList({ messages }: { messages: InboxMessage[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [target, setTarget] = useState<InboxMessage | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  // Filtering here rather than on the server: the inbox is one person's messages, already loaded,
  // and typing should narrow the list without a round trip.
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      !needle
        ? messages
        : messages.filter((m) => [m.name, m.email, m.subject, m.message].some((field) => field?.toLowerCase().includes(needle))),
    [messages, needle]
  );
  const pageData = useMemo(() => paginate(shown, page, PAGE_SIZE), [shown, page]);

  const toggleRead = (m: InboxMessage, read: boolean) =>
    startTransition(async () => {
      const r = await setMessageRead({ id: m.id, read });
      if (!r.ok) toast.error(r.error);
    });

  const open = (m: InboxMessage) => {
    setOpenId(openId === m.id ? null : m.id);
    if (!m.readAt && openId !== m.id) toggleRead(m, true); // opening a message marks it as read
  };

  const confirmDelete = () => {
    if (!target) return;
    const m = target;
    startTransition(async () => {
      const r = await deleteMessage(m.id);
      setTarget(null);
      if (!r.ok) return toast.error(r.error);
      const snap = r.data;
      toast.success("Pesan dihapus", {
        action: { label: "Urungkan", onClick: () => void restoreMessage({ name: snap.name, email: snap.email, subject: snap.subject, message: snap.message, createdAt: snap.createdAt, readAt: snap.readAt }).then((x) => (x.ok ? toast.success("Pesan dipulihkan") : toast.error(x.error))) },
      });
    });
  };

  if (messages.length === 0) {
    return <EmptyState icon={FiInbox} title="Belum ada pesan" description="Pesan yang dikirim lewat formulir kontak publik akan muncul di sini." />;
  }

  return (
    <>
      <div className="position-relative mb-2" style={{ maxWidth: 360 }}>
        <FiSearch className="position-absolute top-50 translate-middle-y ms-3 text-muted" aria-hidden />
        <input
          type="search"
          className="form-control form-control-sm ps-5"
          placeholder="Cari nama, email, atau pesan"
          aria-label="Cari pesan"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
      </div>
      {needle && (
        <p className="text-muted small mb-0" role="status">
          {shown.length} dari {messages.length} pesan cocok dengan “{query.trim()}”
        </p>
      )}

      {shown.length === 0 ? (
        <EmptyState
          icon={FiSearch}
          title="Tidak ada pesan yang cocok"
          description="Coba kata kunci lebih pendek, atau kata lain dari nama atau pesan pengirim."
          actionLabel="Hapus pencarian"
          onAction={() => setQuery("")}
        />
      ) : (
      <AnimatedList as="ul" className="list-unstyled mb-0">
        {pageData.items.map((m) => {
          const unread = !m.readAt;
          const isOpen = openId === m.id;
          return (
            <li key={m.id} className="border-top">
              <button type="button" className="btn w-100 text-start px-0 py-3 d-flex align-items-start gap-3 border-0" aria-expanded={isOpen} onClick={() => open(m)}>
                {/* Sender initials, with the unread dot on the avatar's corner. */}
                <span className={`inbox-avatar${unread ? " is-unread" : ""}`} aria-hidden>
                  {initials(m.name)}
                </span>
                <span className="flex-grow-1 min-w-0">
                  <span className="d-flex flex-wrap gap-2 align-items-baseline">
                    <strong className={unread ? "" : "fw-normal"}>{m.name}</strong>
                    {unread && <span className="badge bg-primary">Baru</span>}
                    <span className="text-muted small" title={fmt(m.createdAt)}>
                      {ago(m.createdAt)}
                    </span>
                  </span>
                  <span className={`d-block ${isOpen ? "" : "text-truncate"} ${unread ? "fw-semibold" : ""}`}>{m.subject || "(tanpa subjek)"}</span>
                  {!isOpen && <span className="d-block text-muted small text-truncate">{m.message}</span>}
                </span>
              </button>
              {isOpen && (
                <div className="pb-3 ps-4 ms-2">
                  <p className="mb-2 small text-muted">
                    <FiMail className="me-1" aria-hidden />
                    <a href={`mailto:${m.email}`}>{m.email}</a>
                  </p>
                  <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.message}</p>
                  <div className="d-flex flex-wrap gap-2">
                    <a className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || "pesanmu"}`)}`}>
                      <FiCornerUpLeft aria-hidden /> Balas
                    </a>
                    <button type="button" className="btn btn-sm btn-outline-secondary" disabled={isPending} onClick={() => toggleRead(m, !!unread)}>
                      Tandai {unread ? "sudah dibaca" : "belum dibaca"}
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1" onClick={() => setTarget(m)}>
                      <FiTrash2 aria-hidden /> Hapus
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </AnimatedList>
      )}
      <PaginationControls
        page={pageData.page}
        pageCount={pageData.pageCount}
        start={pageData.start}
        end={pageData.end}
        total={pageData.total}
        itemLabel="pesan"
        onPageChange={setPage}
      />
      {target && <ConfirmDialog title="Hapus pesan?" message={`Pesan dari ${target.name} akan dihapus. Kamu bisa mengurungkannya sesaat setelahnya.`} isPending={isPending} onConfirm={confirmDelete} onCancel={() => setTarget(null)} />}
    </>
  );
}
