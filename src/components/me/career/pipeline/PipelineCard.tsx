"use client";

import { useDraggable } from "@dnd-kit/core";
import { FiBell, FiCalendar, FiClock, FiMapPin } from "react-icons/fi";
import StarRating from "../StarRating";
import { useCareerPanel } from "../ApplicationPanel";
import { daysSince, followUpDue, shortAge, stageStart, untilLabel } from "@/features/career/insights";
import type { ApplicationDto } from "@/features/career/types";

/** The card face, shared by the card in its column and the lifted copy under the pointer. */
export function PipelineCardBody({ application, nextInterview, now }: { application: ApplicationDto; nextInterview?: string; now: Date }) {
  const inStage = daysSince(stageStart(application), now);
  const nudge = followUpDue(application, now);
  const { open } = useCareerPanel();
  return (
    <>
      <div className="pl-card-head">
        <span className="pl-avatar" aria-hidden>
          {application.companyName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <div className="pl-company">{application.companyName}</div>
          <button type="button" className="pl-role" onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={() => open(application.id)}
          >
            {application.roleTitle}
          </button>
        </div>
      </div>
      {(application.location || application.workMode) && (
        <div className="pl-meta">
          <FiMapPin aria-hidden />
          {[application.location, application.workMode && application.workMode[0].toUpperCase() + application.workMode.slice(1)].filter(Boolean).join(" · ")}
        </div>
      )}
      {application.excitement && <StarRating value={application.excitement} small />}
      <div className="pl-foot">
        {nextInterview ? (
          <span className="pl-pill pl-pill--interview">
            <FiCalendar aria-hidden /> Wawancara {untilLabel(new Date(nextInterview), now)}
          </span>
        ) : nudge !== null ? (
          <span className="pl-pill pl-pill--nudge" title="Lama tanpa balasan: email follow-up singkat sering membantu">
            <FiClock aria-hidden /> Follow-up · {shortAge(nudge)}
          </span>
        ) : application.followUpOn ? (
          <span className="pl-pill pl-pill--interview" title="Tanggal follow-up yang kamu atur">
            <FiBell aria-hidden /> Follow-up {new Date(`${application.followUpOn}T00:00:00`).toLocaleDateString("id-ID", { month: "short", day: "numeric" })}
          </span>
        ) : (
          <span className="pl-age" title="Waktu di tahap ini">
            {inStage === 0 ? "Baru hari ini" : `${shortAge(inStage)} di tahap ini`}
          </span>
        )}
      </div>
    </>
  );
}

export default function PipelineCard({ application, nextInterview, now }: { application: ApplicationDto; nextInterview?: string; now: Date }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: application.id });

  return (
    <div
      ref={setNodeRef}
      className={`pl-card${isDragging ? " is-placeholder" : ""}`}
      {...listeners}
      {...attributes}
      aria-label={`${application.roleTitle} di ${application.companyName}. Seret untuk mengubah tahap`}
      aria-roledescription="lamaran yang bisa diseret"
    >
      <PipelineCardBody application={application} nextInterview={nextInterview} now={now} />
    </div>
  );
}
