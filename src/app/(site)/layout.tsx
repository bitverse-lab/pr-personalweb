// The public site's stylesheet (the Fronter template) loads here, not in the root layout, so the
// workspace (/me) never carries it. /me has its own stylesheet (src/styles/me).
import "@/styles/legacy/scss/style.scss";
import "@/styles/legacy/css/materialdesignicons.min.css";
import ScrollTop from "@/components/layout/ScrollTop";
import Analytics from "@/components/shared/Analytics";
import PublicTerminal from "@/components/shared/PublicTerminal";
import { getTerminalIndex } from "@/lib/data/terminal";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const terminal = await getTerminalIndex();
  return (
    <>
      {children}
      <PublicTerminal index={terminal} />
      <ScrollTop />
      <Analytics />
    </>
  );
}
