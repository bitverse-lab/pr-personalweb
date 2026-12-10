"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiChevronDown, FiInbox, FiLogOut, FiSearch, FiSettings, FiUser } from "react-icons/fi";
import { OPEN_SEARCH_EVENT } from "@/components/me/CommandPalette";
import { applyTheme, THEME_KEY, type Theme } from "@/lib/theme";

interface MeHeaderProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
  unreadMessages?: number;
  signOutAction: () => Promise<void>;
}

/** WorldNIC's segmented Light / Dark switch. */
function ThemeSegment() {
  // Unknown until mount: the server cannot see the stored choice.
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);

  const pick = (next: Theme) => {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage blocked: the switch still works for this page.
    }
    applyTheme(next);
  };

  return (
    <div className="me-theme-seg" role="group" aria-label="Tema">
      {(["light", "dark"] as const).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} className={theme === t ? "active" : ""} onClick={() => pick(t)}>
          {t === "light" ? "Terang" : "Gelap"}
        </button>
      ))}
    </div>
  );
}

function UserMenu({ user, signOutAction }: Pick<MeHeaderProps, "user" | "signOutAction">) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = user.name || "Pemilik";
  return (
    <div className="position-relative" ref={ref}>
      <button type="button" className="me-user-chip" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" width={30} height={30} referrerPolicy="no-referrer" />
        ) : (
          <span className="me-user-initial" aria-hidden>{name.charAt(0).toUpperCase()}</span>
        )}
        <span className="me-user-name">{name}</span>
        <FiChevronDown aria-hidden />
      </button>
      {open && (
        <div className="me-user-menu">
          <div className="me-user-menu-head">
            <div className="fw-semibold text-truncate">{name}</div>
            <div className="text-muted small text-truncate">{user.email}</div>
          </div>
          <Link href="/me/settings/profile" className="me-user-menu-item" onClick={() => setOpen(false)}>
            <FiUser aria-hidden /> Profil
          </Link>
          <Link href="/me/settings/account" className="me-user-menu-item" onClick={() => setOpen(false)}>
            <FiSettings aria-hidden /> Akun
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="me-user-menu-item text-danger">
              <FiLogOut aria-hidden /> Keluar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Desktop top bar in the WorldNIC layout; phones keep their own app bar. */
export default function MeHeader({ user, unreadMessages = 0, signOutAction }: MeHeaderProps) {
  return (
    <header className="me-header d-none d-lg-flex">
      <button type="button" className="me-header-search" aria-label="Cari dan perintah (Ctrl+K)" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
        <FiSearch aria-hidden /> <span className="flex-grow-1">Cari apa saja…</span> <kbd>Ctrl K</kbd>
      </button>
      <ThemeSegment />
      <div className="ms-auto d-flex align-items-center gap-2">
        <Link href="/me/inbox" className="me-header-icon" aria-label={unreadMessages > 0 ? `Kotak masuk, ${unreadMessages} belum dibaca` : "Kotak masuk"}>
          <FiInbox aria-hidden />
          {unreadMessages > 0 && <span className="me-header-count" aria-hidden>{unreadMessages > 99 ? "99+" : unreadMessages}</span>}
        </Link>
        <Link href="/me/settings" className="me-header-icon" aria-label="Pengaturan">
          <FiSettings aria-hidden />
        </Link>
        <UserMenu user={user} signOutAction={signOutAction} />
      </div>
    </header>
  );
}
