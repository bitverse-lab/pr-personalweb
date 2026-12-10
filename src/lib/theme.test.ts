import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTheme, THEME_SCRIPT } from "./theme";

describe("resolveTheme", () => {
  it("follows the system until the visitor chooses", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("purple", false)).toBe("light");
  });
});

describe("THEME_SCRIPT", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("decides like resolveTheme", () => {
    for (const stored of [null, "light", "dark", "purple"]) {
      for (const systemDark of [true, false]) {
        const root = { dataset: {} as Record<string, string> };
        vi.stubGlobal("localStorage", { getItem: () => stored });
        vi.stubGlobal("matchMedia", () => ({ matches: systemDark }));
        vi.stubGlobal("document", { documentElement: root });
        new Function(THEME_SCRIPT)();
        expect(root.dataset.theme, `${stored} ${systemDark}`).toBe(resolveTheme(stored, systemDark));
      }
    }
  });
});
