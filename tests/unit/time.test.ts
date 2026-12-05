import { describe, expect, it } from "vitest";
import { riyadhNow, toMinutes } from "@/lib/riyadh-time";

describe("riyadhNow", () => {
  it("is three hours ahead of UTC", () => {
    // Tuesday 2026-12-01 10:15 UTC → 13:15 in Riyadh, still Tuesday.
    expect(riyadhNow(new Date("2026-12-01T10:15:00Z"))).toEqual({ weekday: 2, minutes: 13 * 60 + 15 });
  });

  it("rolls over to the next day after 9 pm UTC", () => {
    // Tuesday 22:30 UTC is already Wednesday 01:30 in Riyadh (the bug the helper fixed).
    expect(riyadhNow(new Date("2026-12-01T22:30:00Z"))).toEqual({ weekday: 3, minutes: 90 });
  });

  it("reports midnight as 0, not 24:00", () => {
    expect(riyadhNow(new Date("2026-12-01T21:00:00Z")).minutes).toBe(0);
  });
});

describe("toMinutes", () => {
  it("parses HH:MM", () => {
    expect(toMinutes("08:00")).toBe(480);
    expect(toMinutes(" 13:45 ")).toBe(825);
  });
});
