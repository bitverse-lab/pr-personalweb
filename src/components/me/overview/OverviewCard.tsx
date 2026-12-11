import Link from "next/link";
import type { IconType } from "react-icons";
import { FiArrowRight } from "react-icons/fi";
import type { StatTone } from "@/components/me/StatCard";

interface OverviewCardProps {
  title: string;
  icon: IconType;
  href?: string;
  linkLabel?: string;
  /** Same colour as the section in the sidebar. */
  tone?: StatTone;
  children: React.ReactNode;
}

/** A dashboard panel in the WorldNIC style: a bordered header (icon, title, link) above the content. */
export default function OverviewCard({ title, icon: Icon, href, linkLabel = "Buka", tone = "blue", children }: OverviewCardProps) {
  return (
    <div className="card h-100 me-overview-card">
      <div className="card-header me-overview-card-heading">
        <span className={`me-nav-ico me-nav-ico--${tone}`} aria-hidden="true">
          <Icon />
        </span>
        <h2 className="card-title">{title}</h2>
        {href && (
          <Link href={href} className="small d-inline-flex align-items-center gap-1 text-nowrap ms-auto">
            {linkLabel} <FiArrowRight aria-hidden />
          </Link>
        )}
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}
