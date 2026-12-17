import PocketBoard from "@/components/me/money/PocketBoard";
import { getMoneyOverview, getMoneyToday } from "@/features/money/actions";

export default async function PocketsPage() {
  const [overview, today] = await Promise.all([getMoneyOverview(), getMoneyToday()]);
  return <PocketBoard overview={overview} today={today} />;
}
