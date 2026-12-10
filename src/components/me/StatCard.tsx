import Link from "next/link";
import type { IconType } from "react-icons";
import NumberFlow from "@number-flow/react";

export type StatTone = "blue" | "info" | "red" | "green" | "yellow" | "orange" | "purple" | "lime" | "slate";

export interface StatCardProps {
  label: string;
  value: string | number;
  /** One line under the number: what it counts, or what comes next. */
  hint?: string;
  /** Small tinted pill beside the label (a change, a status), as on the WorldNIC dashboard. */
  badge?: { text: string; tone: "primary" | "success" | "warning" | "danger" | "info" | "secondary" };
  icon?: IconType;
  /** Colour of the icon tile; the same palette as the sidebar. */
  tone?: StatTone;
  /** Makes the whole card a link to where the number comes from. */
  href?: string;
}

/** A dashboard figure: label, a large number, an optional badge and hint. */
export default function StatCard({ label, value, hint, badge, icon: Icon, tone = "blue", href }: StatCardProps) {
  const body = (
    <div className="card-body">
      <div className="me-stat-head">
        {Icon && (
          <span className={`me-nav-ico me-nav-ico--${tone}`} aria-hidden>
            <Icon />
          </span>
        )}
        <span className="me-stat-label">{label}</span>
        {badge && <span className={`badge bg-soft-${badge.tone} ms-auto`}>{badge.text}</span>}
      </div>
      <div className="me-stat-value">{typeof value === "number" ? <NumberFlow value={value} /> : value}</div>
      {hint && <div className="me-stat-hint">{hint}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="card me-stat card-hover h-100 text-reset text-decoration-none">
      {body}
    </Link>
  ) : (
    <div className="card me-stat h-100">{body}</div>
  );
}
