import { redirect } from "next/navigation";

// The summary tab arrives with bills (PR 3); until then Keuangan opens on the pockets.
export default function MoneyPage() {
  redirect("/me/money/pockets");
}
