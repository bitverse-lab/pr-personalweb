import MeCrumbs from "@/components/me/MeCrumbs";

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
      <MeCrumbs trail={backHref ? [{ href: backHref, label: backLabel ?? "Kembali" }] : []} current={title} />
      <h1 className="h4 mb-1">{title}</h1>
      {description && <p className="me-page-desc text-muted mb-0">{description}</p>}
    </div>
  );
}
