import Link from "next/link";

export interface Crumb {
  href: string;
  label: string;
}

/** WorldNIC-style breadcrumb: Ringkasan / …parents / current page. */
export default function MeCrumbs({ trail = [], current }: { trail?: Crumb[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="me-crumbs">
        <li>
          <Link href="/me">Ringkasan</Link>
        </li>
        {trail.map((c) => (
          <li key={c.href}>
            <Link href={c.href}>{c.label}</Link>
          </li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}
