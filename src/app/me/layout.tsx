import "@/styles/me/me.scss";
import { Inter } from "next/font/google";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/server/auth";
import MeSidebar from "@/components/layout/MeSidebar";
import MeHeader from "@/components/layout/MeHeader";
import { ToastProvider } from "@/components/shared/ToastProvider";
import ToastStack from "@/components/shared/ToastStack";
import TimezoneCookie from "@/components/shared/TimezoneCookie";
import CommandPalette from "@/components/me/CommandPalette";
import ActionErrorWatcher from "@/components/me/ActionErrorWatcher";
import ReminderWatcher from "@/components/me/calendar/ReminderWatcher";
import { getUnreadMessageCount } from "@/features/contact/actions";
import { getProfile } from "@/lib/data/profile";

// WorldNIC's typeface, self-hosted by next/font; the stylesheet reads it through --font-inter.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export default async function MeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) {
    redirect("/login");
  }

  const [unreadMessages, profile] = await Promise.all([getUnreadMessageCount().catch(() => 0), getProfile()]);
  // The Google picture first; the site's About photo when the account has none.
  const user = {
    ...session.user,
    name: session.user?.name || profile.fullName,
    image: session.user?.image || profile.aboutPhotoUrl,
  };

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <ToastProvider>
      {/* One wrapper for everything, toasts and dialogs included, so the theme tokens reach them. */}
      <div className={`me-shell ${inter.variable}`}>
        <a
          href="#me-main"
          className="visually-hidden-focusable position-fixed top-0 start-0 m-2 p-2 bg-white text-dark rounded shadow"
          style={{ zIndex: 2000 }}
        >
          Lompat ke konten utama
        </a>
        <div className="me-frame">
          <MeSidebar
            user={user}
            signOutAction={signOutAction}
            unreadMessages={unreadMessages}
          />
          <div className="me-body">
            <MeHeader user={user} signOutAction={signOutAction} unreadMessages={unreadMessages} />
            <main id="me-main" tabIndex={-1} className="me-main">
              {children}
            </main>
          </div>
        </div>
        <ToastStack />
        <ActionErrorWatcher />
        <ReminderWatcher />
        <TimezoneCookie />
        <CommandPalette />
      </div>
    </ToastProvider>
  );
}
