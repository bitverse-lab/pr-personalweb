"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/shared/ThemeToggle";
import UserAvatar from "@/components/me/UserAvatar";
import { OPEN_SEARCH_EVENT } from "@/components/me/CommandPalette";
import type { IconType } from "react-icons";
import NumberFlow from "@number-flow/react";
import {
  FiHome,
  FiCalendar,
  FiCheckSquare,
  FiBriefcase,
  FiHeart,
  FiPocket,
  FiBook,
  FiFileText,
  FiFolder,
  FiImage,
  FiMessageSquare,
  FiInbox,
  FiSettings,
  FiUser,
  FiShield,
  FiDatabase,
  FiSearch,
  FiX,
  FiLogOut,
  FiGrid,
} from "react-icons/fi";

interface NavItem {
  label: string;
  href: string;
  icon: IconType;
  /** Colour of the icon tile; each maps to a palette token in _me-shell.scss. */
  tone: "blue" | "info" | "red" | "green" | "yellow" | "orange" | "purple" | "lime" | "slate";
}

interface NavGroup {
  title: string | null;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [
      { label: "Ringkasan", href: "/me", icon: FiHome, tone: "blue" },
      { label: "Kotak masuk", href: "/me/inbox", icon: FiInbox, tone: "info" },
    ],
  },
  {
    title: "Kerja",
    items: [
      { label: "Kalender", href: "/me/calendar", icon: FiCalendar, tone: "red" },
      { label: "Tugas", href: "/me/tasks", icon: FiCheckSquare, tone: "green" },
      { label: "Karier", href: "/me/career", icon: FiBriefcase, tone: "yellow" },
    ],
  },
  {
    title: "Hidup",
    items: [
      { label: "Kesehatan", href: "/me/health", icon: FiHeart, tone: "orange" },
      { label: "Keuangan", href: "/me/money", icon: FiPocket, tone: "green" },
      { label: "Jurnal", href: "/me/journal", icon: FiBook, tone: "purple" },
    ],
  },
  {
    title: "Konten",
    items: [
      { label: "Proyek", href: "/me/projects", icon: FiFolder, tone: "blue" },
      { label: "Artikel", href: "/me/articles", icon: FiFileText, tone: "info" },
      { label: "Testimoni", href: "/me/testimonials", icon: FiMessageSquare, tone: "purple" },
      { label: "Media", href: "/me/media", icon: FiImage, tone: "lime" },
    ],
  },
  {
    title: "Pengaturan",
    items: [
      { label: "Pengaturan", href: "/me/settings", icon: FiSettings, tone: "slate" },
      { label: "Profil", href: "/me/settings/profile", icon: FiUser, tone: "slate" },
      { label: "Akun", href: "/me/settings/account", icon: FiShield, tone: "slate" },
      { label: "Data", href: "/me/settings/data", icon: FiDatabase, tone: "slate" },
    ],
  },
];

interface MeSidebarProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
  unreadMessages?: number;
  signOutAction: () => Promise<void>;
}

function isActive(pathname: string, href: string): boolean {
  return href === "/me" ? pathname === "/me" : pathname.startsWith(href);
}

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

// Phones get an app-style bottom bar: the four places used daily, plus "More" for the rest.
const BOTTOM_ITEMS = ["/me", "/me/tasks", "/me/calendar", "/me/health"].map((href) => ALL_ITEMS.find((i) => i.href === href)!);

// The longest matching href names the page, so /me/settings/profile reads "Profile", not "Settings".
function pageTitle(pathname: string): string {
  const match = ALL_ITEMS.filter((i) => isActive(pathname, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? "Personal OS";
}

const THEME_LABELS = { label: "Tema gelap", toLight: "Ganti ke tema terang", toDark: "Ganti ke tema gelap" };

function SearchButton({ onOpen }: { onOpen?: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-sm btn-outline-secondary w-100 d-flex align-items-center gap-2 mb-3 text-start"
      onClick={() => {
        onOpen?.();
        window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
      }}
      aria-label="Cari dan perintah (Ctrl+K)"
    >
      <FiSearch aria-hidden /> <span className="flex-grow-1">Cari…</span> <kbd className="small d-none d-lg-inline">Ctrl K</kbd>
    </button>
  );
}

function NavLinks({ pathname, onNavigate, unread = 0 }: { pathname: string; onNavigate?: () => void; unread?: number }) {
  // Highlight the clicked item immediately instead of waiting for the new page to arrive.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [pathname]);
  const current = pending ?? pathname;
  return (
    <>
      {NAV_GROUPS.map((group) => (
        <div key={group.title ?? "root"} className="mb-3">
          {group.title && <div className="me-nav-group-title px-3 mb-1">{group.title}</div>}
          {group.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                setPending(item.href);
                onNavigate?.();
              }}
              aria-current={isActive(current, item.href) ? "page" : undefined}
              className={`me-nav-link ${isActive(current, item.href) ? "active" : ""}`}
            >
              <span className={`me-nav-ico me-nav-ico--${item.tone}`} aria-hidden><item.icon /></span> {item.label}
              {item.href === "/me/inbox" && unread > 0 && (
                <span className="badge bg-primary ms-auto" aria-label={`${unread} pesan belum dibaca`}><NumberFlow value={unread} aria-hidden /></span>
              )}
            </Link>
          ))}
        </div>
      ))}
    </>
  );
}

function UserFooter({ user, signOutAction }: MeSidebarProps) {
  return (
    <div className="mt-auto pt-3 border-top">
      <div className="mb-2">
        <div className="fw-medium small text-truncate">{user.name}</div>
        <div className="text-muted small text-truncate">{user.email}</div>
      </div>
      <form action={signOutAction}>
        <button type="submit" className="btn btn-sm btn-outline-primary d-flex align-items-center gap-2">
          <FiLogOut /> Keluar
        </button>
      </form>
    </div>
  );
}

export default function MeSidebar({ user, signOutAction, unreadMessages = 0 }: MeSidebarProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // The mobile menu behaves like a dialog: Escape closes it and focus moves into it while it is open.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    document.addEventListener("keydown", onKey);
    // The close button, not the first link: a focused link reads as the selected section.
    document.querySelector<HTMLElement>(".me-drawer .me-icon-btn")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // Large-title pattern: the page's own h1 is the title; the app bar shows one only once that h1
  // has scrolled under it. Pages render late (loading.tsx, streaming), hence the mutation observer.
  const [showTitle, setShowTitle] = useState(false);
  useEffect(() => {
    const main = document.getElementById("me-main");
    if (!main) return;
    const update = () => {
      const h1 = main.querySelector("h1");
      setShowTitle(!h1 || h1.getBoundingClientRect().bottom < 56);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      mo.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [pathname]);

  return (
    <>
      <aside className="me-sidebar d-none d-lg-flex flex-column">
        {/* Search, theme and the account live in MeHeader on desktop, as in WorldNIC. */}
        <Link href="/me/settings/profile" className="me-sidebar-user" aria-label={`${user.name || "Pemilik"} — profil`}>
          <UserAvatar name={user.name || "Pemilik"} image={user.image} size={42} />
          <span className="me-sidebar-user-text">
            <span className="me-sidebar-user-name">{user.name || "Pemilik"}</span>
            <span className="me-sidebar-user-sub">Personal OS</span>
          </span>
        </Link>
        <nav aria-label="Navigasi utama" className="flex-grow-1 overflow-auto">
          <NavLinks pathname={pathname} unread={unreadMessages} />
        </nav>
      </aside>

      <header className={`me-topbar d-lg-none${showTitle ? " is-scrolled" : ""}`}>
        <div className={`me-topbar-title${showTitle ? "" : " is-hidden"}`}>{pageTitle(pathname)}</div>
        <ThemeToggle className="me-icon-btn" labels={THEME_LABELS} />
        <button type="button" className="me-icon-btn" aria-label="Cari dan perintah" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
          <FiSearch aria-hidden />
        </button>
      </header>

      <nav className="me-bottom-nav d-lg-none" aria-label="Navigasi utama">
        {BOTTOM_ITEMS.map((item) => (
          <Link key={item.href} href={item.href} className="me-bottom-link" aria-current={isActive(pathname, item.href) ? "page" : undefined}>
            <span className="me-bottom-icon"><item.icon aria-hidden /></span>
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          className="me-bottom-link"
          aria-current={!isOpen && !BOTTOM_ITEMS.some((i) => isActive(pathname, i.href)) ? "page" : undefined}
          aria-expanded={isOpen}
          aria-label={unreadMessages > 0 ? `Lainnya, ${unreadMessages} pesan belum dibaca` : "Lainnya"}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className="me-bottom-icon">
            <FiGrid aria-hidden />
            {unreadMessages > 0 && <span className="me-bottom-dot" aria-hidden />}
          </span>
          Lainnya
        </button>
      </nav>

      {isOpen && (
        <>
          <div role="presentation" className="me-drawer-backdrop d-lg-none" onClick={() => setIsOpen(false)} />
          <aside className="me-drawer d-lg-none d-flex flex-column" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <div className="me-drawer-handle" aria-hidden />
            <div className="d-flex align-items-center justify-content-between mb-2">
              <div className="me-sidebar-brand pb-0">Personal OS</div>
              <button type="button" className="me-icon-btn" aria-label="Tutup menu" onClick={() => setIsOpen(false)}>
                <FiX aria-hidden />
              </button>
            </div>
            <SearchButton onOpen={() => setIsOpen(false)} />
            <nav aria-label="Semua bagian" className="flex-grow-1 overflow-auto">
              <NavLinks pathname={pathname} onNavigate={() => setIsOpen(false)} unread={unreadMessages} />
            </nav>
            <UserFooter user={user} signOutAction={signOutAction} />
          </aside>
        </>
      )}
    </>
  );
}
