"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { FiBell, FiCalendar, FiDollarSign, FiEdit2, FiExternalLink, FiMapPin, FiMaximize2, FiSend, FiStar, FiX } from "react-icons/fi";
import ApplicationFormDialog from "./ApplicationFormDialog";
import StageSelect from "./StageSelect";
import StarRating from "./StarRating";
import { updateApplication } from "@/features/career/actions";
import { useToast } from "@/components/shared/ToastProvider";
import { untilLabel } from "@/features/career/insights";
import type { ApplicationStatus } from "@/db/schema/career";
import type { ApplicationDto } from "@/features/career/types";

interface CareerPanelApi {
  open: (id: string) => void;
  add: (status?: ApplicationStatus) => void;
}

const PanelContext = createContext<CareerPanelApi>({ open: () => {}, add: () => {} });

/** Cards and rows call `open(id)` to show an application on the right; columns call `add(status)`. */
export const useCareerPanel = () => useContext(PanelContext);

/** Excitement and follow-up date, saved the moment they change. */
function QuickFields({ application }: { application: ApplicationDto }) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const save = (patch: { excitement?: number | null; followUpOn?: string | null }, done: string) =>
    startTransition(async () => {
      const result = await updateApplication({ id: application.id, ...patch });
      if (result.ok) toast.success(done);
      else toast.error(result.error);
    });

  return (
    <>
      <div>
        <dt><FiStar aria-hidden /> Antusiasme</dt>
        <dd>
          <StarRating
            value={application.excitement}
            disabled={pending}
            onChange={(excitement) => save({ excitement }, excitement ? `Dinilai ${excitement} dari 5` : "Penilaian dihapus")}
          />
        </dd>
      </div>
      <div>
        <dt><label htmlFor="panel-follow-up" className="d-inline-flex align-items-center gap-2 m-0"><FiBell aria-hidden /> Follow-up pada</label></dt>
        <dd>
          <input
            id="panel-follow-up"
            type="date"
            className="form-control form-control-sm"
            // Keyed by the saved value below, so the field resets to whatever the server holds.
            defaultValue={application.followUpOn ?? ""}
            disabled={pending}
            onChange={(e) => {
              // Typing a date fires on every segment; a half-typed year ("0002") is not a choice yet.
              if (e.target.value && e.target.value < "2000") return;
              save({ followUpOn: e.target.value || null }, e.target.value ? "Follow-up diatur" : "Follow-up dihapus");
            }}
          />
        </dd>
      </div>
    </>
  );
}

const workModeLabel = (mode: string) => mode[0].toUpperCase() + mode.slice(1);

/**
 * Career frame: whatever view is showing, plus a details panel on the right (Teal's side panel)
 * so a quick look or a stage change does not cost a page load. The panel reads the application
 * from the server's latest list by id, so a change made anywhere shows up without syncing.
 */
export default function CareerPanelProvider({
  applications,
  nextInterviews,
  companies,
  children,
}: {
  applications: ApplicationDto[];
  nextInterviews: Record<string, string>;
  companies: string[];
  children: ReactNode;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<ApplicationStatus | null>(null);
  const [editing, setEditing] = useState(false);
  const application = openId ? applications.find((a) => a.id === openId) : undefined;
  const close = () => setOpenId(null);

  useEffect(() => {
    if (!application) return;
    const onKey = (e: KeyboardEvent) => {
      // A dialog on top (edit form) handles its own Escape.
      if (e.key === "Escape" && !document.querySelector('[role="dialog"], [role="alertdialog"]')) setOpenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [application]);

  const interview = application ? nextInterviews[application.id] : undefined;

  return (
    <PanelContext.Provider value={{ open: setOpenId, add: (status = "wishlist") => setAdding(status) }}>
      {children}
      {application && (
        <>
          <div className="career-scrim" onClick={close} aria-hidden />
          <aside className="career-panel" aria-label="Detail lamaran">
            <div className="career-panel-head">
              <span className="pl-avatar" aria-hidden>
                {application.companyName.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-grow-1">
                <div className="pl-company">{application.companyName}</div>
                <h2 className="career-panel-role">{application.roleTitle}</h2>
              </div>
              <button type="button" className="cal-icon-btn" onClick={close} aria-label="Tutup detail">
                <FiX aria-hidden />
              </button>
            </div>

            <StageSelect
              key={application.status}
              id={application.id}
              status={application.status}
              companyName={application.companyName}
              label="Tahap"
              className="mb-3"
            />

            <dl className="career-facts">
              <QuickFields key={`${application.id}:${application.excitement}:${application.followUpOn}`} application={application} />
              {interview && (
                <div>
                  <dt><FiCalendar aria-hidden /> Wawancara berikutnya</dt>
                  <dd className="text-primary fw-medium">{untilLabel(new Date(interview), new Date())}</dd>
                </div>
              )}
              {(application.location || application.workMode) && (
                <div>
                  <dt><FiMapPin aria-hidden /> Lokasi</dt>
                  <dd>{[application.location, application.workMode && workModeLabel(application.workMode)].filter(Boolean).join(" · ")}</dd>
                </div>
              )}
              {application.salaryRange && (
                <div>
                  <dt><FiDollarSign aria-hidden /> Gaji</dt>
                  <dd>{application.salaryRange}</dd>
                </div>
              )}
              {application.appliedAt && (
                <div>
                  <dt><FiSend aria-hidden /> Dilamar</dt>
                  <dd>{new Date(`${application.appliedAt}T00:00:00`).toLocaleDateString("id-ID", { month: "short", day: "numeric", year: "numeric" })}</dd>
                </div>
              )}
              {application.jobUrl && (
                <div>
                  <dt><FiExternalLink aria-hidden /> Lowongan</dt>
                  <dd>
                    <a href={application.jobUrl} target="_blank" rel="noopener noreferrer" className="text-break">
                      {application.jobUrl.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {application.notes && <p className="career-panel-notes">{application.notes}</p>}

            <div className="d-flex flex-wrap gap-2 mt-3">
              <Link href={`/me/career/applications/${application.id}`} className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1">
                <FiMaximize2 aria-hidden /> Buka
              </Link>
              <button type="button" className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1" onClick={() => setEditing(true)}>
                <FiEdit2 aria-hidden /> Ubah
              </button>
            </div>
            <p className="career-tip">Linimasa, wawancara, kontak, dan dokumen ada di halaman lengkap.</p>
          </aside>
        </>
      )}
      {editing && application && (
        <ApplicationFormDialog application={application} companies={companies} onClose={() => setEditing(false)} />
      )}
      {adding && <ApplicationFormDialog companies={companies} initialStatus={adding} onClose={() => setAdding(null)} />}
    </PanelContext.Provider>
  );
}
