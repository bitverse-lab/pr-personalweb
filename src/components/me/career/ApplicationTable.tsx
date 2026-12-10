"use client";

import { useState } from "react";
import { FiArrowDown, FiArrowUp, FiClock } from "react-icons/fi";
import StageSelect from "./StageSelect";
import StarRating from "./StarRating";
import { useCareerPanel } from "./ApplicationPanel";
import { ALL_STATUSES } from "@/features/career/status";
import { daysSince, followUpDue, shortAge } from "@/features/career/insights";
import type { ApplicationDto } from "@/features/career/types";

type SortKey = "role" | "company" | "stage" | "excitement" | "applied" | "updated";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "role", label: "Posisi" },
  { key: "company", label: "Perusahaan" },
  { key: "stage", label: "Tahap" },
  { key: "excitement", label: "Antusiasme" },
  { key: "applied", label: "Dilamar" },
  { key: "updated", label: "Aktivitas terakhir" },
];

const value = (a: ApplicationDto, key: SortKey): string | number => {
  switch (key) {
    case "role": return a.roleTitle.toLowerCase();
    case "company": return a.companyName.toLowerCase();
    case "stage": return ALL_STATUSES.indexOf(a.status);
    case "excitement": return a.excitement ?? 0;
    // Never-applied rows sink to the bottom when sorting newest first.
    case "applied": return a.appliedAt ?? "";
    case "updated": return new Date(a.updatedAt).getTime();
  }
};

/** Teal-style table: every application on one screen, sortable, stage editable in place. */
export default function ApplicationTable({ applications, nowIso }: { applications: ApplicationDto[]; nowIso: string }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "updated", desc: true });
  const { open } = useCareerPanel();
  const now = new Date(nowIso);

  const rows = [...applications].sort((a, b) => {
    const x = value(a, sort.key);
    const y = value(b, sort.key);
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
  });

  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle career-table mb-0">
        <thead>
          <tr>
            {COLUMNS.map((c) => {
              const on = sort.key === c.key;
              return (
                <th key={c.key} scope="col" aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined}>
                  <button
                    type="button"
                    className="career-sort"
                    onClick={() => setSort({ key: c.key, desc: on ? !sort.desc : c.key === "applied" || c.key === "updated" || c.key === "excitement" })}
                  >
                    {c.label}
                    {on && (sort.desc ? <FiArrowDown aria-hidden /> : <FiArrowUp aria-hidden />)}
                  </button>
                </th>
              );
            })}
            <th scope="col">Gaji</th>
            <th scope="col">Lokasi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const nudge = followUpDue(a, now);
            return (
              <tr key={a.id}>
                <td>
                  <button type="button" className="career-table-role" onClick={() => open(a.id)}>
                    {a.roleTitle}
                  </button>
                </td>
                <td>
                  <span className="d-inline-flex align-items-center gap-2">
                    <span className="pl-avatar pl-avatar--sm" aria-hidden>
                      {a.companyName.charAt(0).toUpperCase()}
                    </span>
                    {a.companyName}
                  </span>
                </td>
                <td style={{ minWidth: 140 }}>
                  <StageSelect key={a.status} id={a.id} status={a.status} companyName={a.companyName} label={`Tahap ${a.roleTitle}`} />
                </td>
                <td className="text-nowrap">
                  <StarRating value={a.excitement} small />
                </td>
                <td className="text-nowrap">
                  {a.appliedAt ? new Date(`${a.appliedAt}T00:00:00`).toLocaleDateString("id-ID", { month: "short", day: "numeric" }) : "–"}
                </td>
                <td className="text-nowrap">
                  {nudge !== null ? (
                    <span className="pl-pill pl-pill--nudge">
                      <FiClock aria-hidden /> Follow-up · {shortAge(nudge)}
                    </span>
                  ) : (
                    <span className="pl-age">{shortAge(daysSince(new Date(a.updatedAt), now))}</span>
                  )}
                </td>
                <td className="text-nowrap">{a.salaryRange ?? "–"}</td>
                <td>{[a.location, a.workMode && a.workMode[0].toUpperCase() + a.workMode.slice(1)].filter(Boolean).join(" · ") || "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
