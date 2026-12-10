"use client";

import { useEffect, useState } from "react";
import { FiMoon, FiSun } from "react-icons/fi";
import { applyTheme, THEME_KEY, type Theme } from "@/lib/theme";

const EN = { label: "Dark theme", toLight: "Switch to light theme", toDark: "Switch to dark theme" };

/** `className` replaces the button's classes (the workspace styles its own); `labels` translates it. */
export default function ThemeToggle({ className = "btn btn-sm btn-icon btn-pills theme-toggle", labels = EN }: { className?: string; labels?: typeof EN }) {
  // Unknown until mount: the server cannot see the visitor's setting.
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage blocked: the switch still works for this page.
    }
    applyTheme(next);
  };

  const dark = theme === "dark";
  return (
    <button type="button" className={className} onClick={toggle} aria-pressed={dark} aria-label={labels.label} title={dark ? labels.toLight : labels.toDark}>
      {dark ? <FiSun aria-hidden /> : <FiMoon aria-hidden />}
    </button>
  );
}
