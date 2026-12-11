import { FiCheckSquare } from "react-icons/fi";
import EmptyState from "@/components/shared/EmptyState";
import DraggableTaskRow from "./DraggableTaskRow";
import OverviewCard from "./OverviewCard";
import AnimatedList from "@/components/shared/AnimatedList";

export interface TaskPreview {
  id: string;
  title: string;
  dueLabel?: string;
  dueTone?: "overdue" | "today" | "soon" | "later";
}

export default function TasksSection({ tasks = [] }: { tasks?: TaskPreview[] }) {
  return (
    <OverviewCard tone="green" title={"Tugas hari ini"} icon={FiCheckSquare}>
      {tasks.length === 0 ? (
        <EmptyState
          icon={FiCheckSquare}
          title="Belum ada tugas"
          description="Tambahkan tugas lewat Catat cepat atau buka daftar tugas untuk merencanakan."
          actionLabel="Buka Tugas"
          actionHref="/me/tasks"
        />
      ) : (
        <AnimatedList as="ul" className="list-unstyled mb-0">
          {tasks.map((task) => (
            <DraggableTaskRow key={task.id} task={task} />
          ))}
        </AnimatedList>
      )}
    </OverviewCard>
  );
}
