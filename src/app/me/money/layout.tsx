import MePageHeader from "@/components/me/MePageHeader";
import MoneyTabs from "@/components/me/money/MoneyTabs";

export default function MoneyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-fluid py-4 px-4">
      <MePageHeader title="Keuangan" description="Rekening, kantong, dan ke mana uangmu pergi." />
      <MoneyTabs />
      {children}
    </div>
  );
}
