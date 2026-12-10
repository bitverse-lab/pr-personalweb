"use client";

import { useTransition } from "react";
import { changeApplicationStatus } from "@/features/career/actions";
import { ALL_STATUSES, STATUS_ACCENT, STATUS_META } from "@/features/career/status";
import { useToast } from "@/components/shared/ToastProvider";
import type { ApplicationStatus } from "@/db/schema/career";

/** Teal-style stage dropdown: change the stage in place, with Undo. The server re-renders the page. */
export default function StageSelect({
  id,
  status,
  companyName,
  label,
  className = "",
}: {
  id: string;
  status: ApplicationStatus;
  companyName: string;
  label: string;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const change = (to: ApplicationStatus, from: ApplicationStatus | null) =>
    startTransition(async () => {
      const result = await changeApplicationStatus({ id, status: to });
      if (!result.ok) return void toast.error(result.error);
      if (from) {
        toast.success(`${companyName} dipindah ke ${STATUS_META[to].label}`, {
          action: { label: "Urungkan", onClick: () => change(from, null) },
        });
      }
    });

  return (
    <select
      className={`form-select form-select-sm career-stage-select ${className}`}
      style={{ ["--accent" as string]: STATUS_ACCENT[status] }}
      value={status}
      disabled={pending}
      aria-label={label}
      onChange={(e) => change(e.target.value as ApplicationStatus, status)}
    >
      {ALL_STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_META[s].label}
        </option>
      ))}
    </select>
  );
}
