import { describe, expect, it } from "vitest";
import { formatGpa, gpaTone, gpaTotals, GRADE_SCALE } from "@/lib/academic";
import type { Grades } from "@/lib/types";

describe("gpa helpers", () => {
  it("formats with two decimals and a dash for missing", () => {
    expect(formatGpa(3.456)).toBe("3.46");
    expect(formatGpa(null)).toBe("—");
  });

  it("maps a GPA to a tone at the band edges", () => {
    expect(gpaTone(3.5)).toBe("ok");
    expect(gpaTone(2.5)).toBe("brand");
    expect(gpaTone(2)).toBe("warn");
    expect(gpaTone(1.99)).toBe("bad");
    expect(gpaTone(undefined)).toBe("neutral");
  });

  it("scale is ordered from best to worst", () => {
    const points = GRADE_SCALE.map((g) => g.points);
    expect([...points].sort((a, b) => b - a)).toEqual(points);
  });

  it("sums quality points and hours across terms", () => {
    const grades = {
      terms: [
        { courses: [{ quality_points: 12, course: { hours: 3 } }, { quality_points: 8, course: { hours: 4 } }] },
        { courses: [{ quality_points: 0, course: null }] },
      ],
    } as unknown as Grades;
    expect(gpaTotals(grades)).toEqual({ qualityPoints: 20, hours: 7 });
  });
});
