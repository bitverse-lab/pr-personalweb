import Link from "next/link";

export interface MePageHeaderProps {
  title: string;
  description?: string;
  /** A parent page; it becomes the middle step of the breadcrumb. */
  backHref?: string;
  backLabel?: string;
}

/** Page title block in the WorldNIC style: a breadcrumb trail above the heading. */
export default function MePageHeader({ title, description, backHref, backLabel }: MePageHeaderProps) {
  return (
    <div className="me-page-header mb-4">
      <nav aria-label="Breadcrumb">
        <ol className="me-crumbs">
          <li>
            <Link href="/me">Ringkasan</Link>
          </li>
          {backHref && (
            <li>
              <Link href={backHref}>{backLabel ?? "Kembali"}</Link>
            </li>
          )}
          <li aria-current="page">{title}</li>
        </ol>
      </nav>
      <h1 className="h4 mb-1">{title}</h1>
      {description && <p className="me-page-desc text-muted mb-0">{description}</p>}
    </div>
  );
}
