import type { ApplicationStatus, InterviewKind, TimelineEventType } from "@/db/schema/career";

export const STATUS_META: Record<ApplicationStatus, { label: string; badge: string }> = {
  wishlist: { label: "Incaran", badge: "badge bg-soft-secondary text-secondary" },
  applied: { label: "Dilamar", badge: "badge bg-soft-primary text-primary" },
  screening: { label: "Seleksi", badge: "badge bg-soft-info text-info" },
  interview: { label: "Wawancara", badge: "badge bg-soft-warning text-warning" },
  offer: { label: "Tawaran", badge: "badge bg-soft-success text-success" },
  rejected: { label: "Ditolak", badge: "badge bg-soft-danger text-danger" },
  withdrawn: { label: "Mundur", badge: "badge bg-soft-secondary text-secondary" },
};

export const PIPELINE_COLUMNS: ApplicationStatus[] = ["wishlist", "applied", "screening", "interview", "offer"];
export const CLOSED_STATUSES: ApplicationStatus[] = ["rejected", "withdrawn"];
export const ALL_STATUSES: ApplicationStatus[] = [...PIPELINE_COLUMNS, ...CLOSED_STATUSES];

export const INTERVIEW_KIND_LABEL: Record<InterviewKind, string> = {
  phone: "Telepon",
  technical: "Teknis",
  hr: "HR",
  onsite: "Di kantor",
  other: "Lainnya",
};

export const TIMELINE_TYPE_LABEL: Record<TimelineEventType, string> = {
  created: "Dibuat",
  status_changed: "Status",
  note: "Catatan",
  interview_scheduled: "Wawancara",
  interview_completed: "Wawancara",
  interview_cancelled: "Wawancara",
  contact_added: "Kontak",
};

// Column accent colors (categorical palette slots + neutral gray for inactive stages).
export const STATUS_ACCENT: Record<ApplicationStatus, string> = {
  wishlist: "#898781",
  applied: "#2a78d6",
  screening: "#e87ba4",
  interview: "#eb6834",
  offer: "#1baf7a",
  rejected: "#e34948",
  withdrawn: "#898781",
};
