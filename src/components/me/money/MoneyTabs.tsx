"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/me/money/pockets", label: "Kantong" },
  { href: "/me/money/transactions", label: "Transaksi" },
];

export default function MoneyTabs() {
  const pathname = usePathname();
  return (
    <nav className="nav me-tabs flex-nowrap overflow-auto mb-4" aria-label="Bagian keuangan">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} className={`nav-link text-nowrap${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
