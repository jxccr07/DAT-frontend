import { describe, expect, it } from "vitest";
import { firstName, initials, parseApiDate } from "@/lib/format";
import { initialOf } from "@/components/advising/chat/avatar";

describe("names", () => {
  it("skips honorifics for the first name", () => {
    expect(firstName("د. محمد القحطاني")).toBe("محمد");
    expect(firstName("Dr. Sara Ali")).toBe("Sara");
    expect(firstName("سارة علي")).toBe("سارة");
  });

  it("keeps a lone title rather than returning nothing", () => {
    expect(firstName("د.")).toBe("د.");
  });

  it("builds two initials without the title", () => {
    expect(initials("د. محمد القحطاني")).toBe("م ق");
    expect(initials("Ahmed")).toBe("A");
    expect(initials("سارة العتيبي")).toBe("س ع");
    expect(initials("علي آل")).toBe("ع آ");
  });

  it("gives one avatar letter without the title", () => {
    expect(initialOf("د. محمد القحطاني")).toBe("م");
    expect(initialOf("Dr Sara")).toBe("S");
    expect(initialOf("  أحمد ناصر ")).toBe("أ");
  });
});

describe("parseApiDate", () => {
  it("reads Laravel's zone-less timestamps as UTC", () => {
    expect(parseApiDate("2026-12-01 21:30:00").toISOString()).toBe("2026-12-01T21:30:00.000Z");
  });

  it("respects an explicit zone", () => {
    expect(parseApiDate("2026-12-01T21:30:00Z").toISOString()).toBe("2026-12-01T21:30:00.000Z");
    expect(parseApiDate("2026-12-02T00:30:00+03:00").toISOString()).toBe("2026-12-01T21:30:00.000Z");
  });
});
