"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getReminderEvents } from "@/features/calendar/actions";
import { expandSeries } from "@/features/calendar/recurrence";
import { useToast } from "@/components/shared/ToastProvider";
import { dueReminders } from "./reminders";
import type { CalendarEventInput } from "./CalendarView";

const FIRED_KEY = "cal:fired-reminders";
const RELOAD_MS = 5 * 60_000;
const TICK_MS = 20_000;

// Fired keys are kept for a day in localStorage, so a reload or a second tab does not repeat one.
function readFired(): Map<string, number> {
  try {
    const raw = JSON.parse(window.localStorage.getItem(FIRED_KEY) ?? "{}") as Record<string, number>;
    const cutoff = Date.now() - 86_400_000;
    return new Map(Object.entries(raw).filter(([, t]) => t > cutoff));
  } catch {
    return new Map();
  }
}
function writeFired(fired: Map<string, number>) {
  try {
    window.localStorage.setItem(FIRED_KEY, JSON.stringify(Object.fromEntries(fired)));
  } catch {
    /* storage blocked: a reload may show a reminder again */
  }
}

/**
 * Event notifications while any /me page is open. Vercel's free cron runs once a day, so there is
 * no server push: the browser checks every few seconds and uses the system notification when
 * allowed, an in-page toast otherwise.
 */
export default function ReminderWatcher() {
  const toast = useToast();
  const router = useRouter();
  const events = useRef<CalendarEventInput[]>([]);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const rows = await getReminderEvents();
        if (live) events.current = rows;
      } catch {
        /* offline or signed out: keep the last list */
      }
    };

    const tick = () => {
      const now = new Date();
      const drawn = expandSeries(events.current, new Date(now.getTime() - 3_600_000), new Date(now.getTime() + 2 * 86_400_000));
      const fired = readFired();
      const due = dueReminders(drawn, now, new Set(fired.keys()));
      if (!due.length) return;
      for (const r of due) {
        fired.set(r.key, Date.now());
        const when = r.start.toLocaleTimeString("id-ID", { hour: "numeric", minute: "2-digit" });
        const mins = Math.round((r.start.getTime() - now.getTime()) / 60_000);
        const body = mins > 0 ? `Mulai dalam ${mins >= 60 ? `${Math.round(mins / 60)} jam` : `${mins} menit`} · ${when}` : `Sekarang · ${when}`;
        if ("Notifikasi" in window && Notification.permission === "granted") {
          const n = new Notification(r.title, { body, tag: r.key });
          n.onclick = () => {
            window.focus();
            router.push("/me/calendar");
            n.close();
          };
        } else {
          toastRef.current.success(`${r.title} · ${body}`, { durationMs: 15_000 });
        }
      }
      writeFired(fired);
    };

    void load().then(tick);
    const reload = setInterval(load, RELOAD_MS);
    const ticker = setInterval(tick, TICK_MS);
    // Saving an event elsewhere in the workspace should count without waiting five minutes.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load().then(tick);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("cal:reminders-changed", onVisible);
    return () => {
      live = false;
      clearInterval(reload);
      clearInterval(ticker);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("cal:reminders-changed", onVisible);
    };
  }, [router]);

  return null;
}
