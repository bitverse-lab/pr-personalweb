import { describe, expect, it } from "vitest";
import { clientIp, createRateLimit } from "./rate-limit";

describe("createRateLimit", () => {
  it("allows the limit per window, then reports the wait", () => {
    const hit = createRateLimit(2, 60_000);
    expect(hit("a", 0)).toBe(0);
    expect(hit("a", 1_000)).toBe(0);
    expect(hit("a", 30_000)).toBe(30);
    expect(hit("b", 30_000)).toBe(0); // keys are counted apart
    expect(hit("a", 60_000)).toBe(0); // a new window
  });

  it("drops the map past 5000 keys and keeps counting", () => {
    const hit = createRateLimit(1, 60_000);
    for (let i = 0; i < 5001; i++) hit(`k${i}`, 0);
    expect(hit("k5001", 0)).toBe(0); // map is cleared here, then "k5001" starts a window
    expect(hit("k5001", 1_000)).toBe(59); // still limited after the clear
  });
});

describe("clientIp", () => {
  it("takes the address the proxy appended, not what the sender wrote", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("");
  });
});
