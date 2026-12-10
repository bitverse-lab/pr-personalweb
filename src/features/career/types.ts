import type { ApplicationStatus, WorkMode } from "@/db/schema/career";

export interface ApplicationDto {
  id: string;
  companyId: string;
  companyName: string;
  roleTitle: string;
  status: ApplicationStatus;
  location: string | null;
  workMode: WorkMode | null;
  jobUrl: string | null;
  salaryRange: string | null;
  appliedAt: string | null;
  notes: string | null;
  /** 1–5 stars, or null when not rated. */
  excitement: number | null;
  /** Follow-up date the owner set (YYYY-MM-DD); replaces the automatic nudge. */
  followUpOn: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** When it entered its current stage (latest status change), or null for rows without history. */
  stageSince: Date | null;
}

export interface UpcomingInterviewDto {
  id: string;
  applicationId: string;
  startAt: Date;
  status: string;
}
