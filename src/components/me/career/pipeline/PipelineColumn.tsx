"use client";

import { useDroppable } from "@dnd-kit/core";
import { FiPlus } from "react-icons/fi";
import PipelineCard from "./PipelineCard";
import { useCareerPanel } from "../ApplicationPanel";
import { STATUS_ACCENT, STATUS_META } from "@/features/career/status";
import type { ApplicationStatus } from "@/db/schema/career";
import type { ApplicationDto } from "@/features/career/types";

const EMPTY_HINT: Partial<Record<ApplicationStatus, string>> = {
  wishlist: "Posisi yang mungkin kamu lamar",
  applied: "Seret ke sini setelah kamu mengirimnya",
  screening: "Panggilan pertama atau seleksi rekruter",
  interview: "Wawancara berjalan",
  offer: "Tawaran yang perlu diputuskan",
  rejected: "Ditutup oleh perusahaan",
  withdrawn: "Ditutup olehmu",
};

export default function PipelineColumn({
  status,
  applications,
  nextInterviews,
  now,
}: {
  status: ApplicationStatus;
  applications: ApplicationDto[];
  nextInterviews: Record<string, string>;
  now: Date;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const { add } = useCareerPanel();

  return (
    <section
      ref={setNodeRef}
      className={`pl-col${isOver ? " is-over" : ""}`}
      style={{ ["--accent" as string]: STATUS_ACCENT[status] }}
      aria-label={`${STATUS_META[status].label}, ${applications.length}`}
    >
      <header className="pl-col-head">
        <span className="pl-col-dot" aria-hidden />
        <h2 className="pl-col-title">{STATUS_META[status].label}</h2>
        <span className="pl-col-count">{applications.length}</span>
        <button type="button" className="pl-col-add" onClick={() => add(status)} aria-label={`Tambah lamaran ke ${STATUS_META[status].label}`}>
          <FiPlus aria-hidden />
        </button>
      </header>
      {applications.length === 0 ? (
        <p className="pl-col-empty">{EMPTY_HINT[status]}</p>
      ) : (
        applications.map((application) => (
          <PipelineCard key={application.id} application={application} nextInterview={nextInterviews[application.id]} now={now} />
        ))
      )}
    </section>
  );
}
