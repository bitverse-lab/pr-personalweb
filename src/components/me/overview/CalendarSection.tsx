import { FiCalendar } from "react-icons/fi";
import EmptyState from "@/components/shared/EmptyState";
import OverviewCard from "./OverviewCard";

export interface EventPreview {
  id: string;
  title: string;
  timeLabel?: string;
  colorHex?: string;
}

export default function CalendarSection({ events = [] }: { events?: EventPreview[] }) {
  return (
    <OverviewCard tone="red" title="Acara mendatang" icon={FiCalendar}>
      {events.length === 0 ? (
        <EmptyState
          icon={FiCalendar}
          title="Tidak ada acara mendatang"
          description="Tampilan hari dan minggu menyusul di fase berikutnya."
          actionLabel="Buka Kalender"
          actionHref="/me/calendar"
        />
      ) : (
        <ul className="list-unstyled mb-0">
          {events.map((event) => (
            <li key={event.id} className="d-flex justify-content-between border-bottom py-2">
              <span className="d-flex align-items-center gap-2">
                {event.colorHex && (
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: event.colorHex }} aria-hidden />
                )}
                {event.title}
              </span>
              {event.timeLabel && <span className="text-muted small">{event.timeLabel}</span>}
            </li>
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}
