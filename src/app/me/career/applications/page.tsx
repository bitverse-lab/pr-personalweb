import { redirect } from "next/navigation";

// The list now lives on /me/career as the Table view; old links and bookmarks land there.
export default function ApplicationsPage({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  const query = new URLSearchParams({ view: "table" });
  if (searchParams.status) query.set("status", searchParams.status);
  if (searchParams.q) query.set("q", searchParams.q);
  redirect(`/me/career?${query}`);
}
