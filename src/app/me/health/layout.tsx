import MePageHeader from "@/components/me/MePageHeader";
import HealthTabs from "@/components/me/health/HealthTabs";

export default function HealthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-fluid py-4 px-4">
      <MePageHeader title="Kesehatan" description="Berat badan, nutrisi, dan latihan — semua tentang tubuhmu di satu tempat." />
      <HealthTabs />
      {children}
    </div>
  );
}
