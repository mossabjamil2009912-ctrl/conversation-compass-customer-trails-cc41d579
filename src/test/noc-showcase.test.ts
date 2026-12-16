import { describe, expect, it } from "vitest";
import { nocWorkingPages } from "@/lib/noc";

describe("nocWorkingPages", () => {
  it.each([3, 4, 5, 6])("groups all working stations by the selected count %i", (count) => {
    const rows = Array.from({ length: 13 }, (_, id) => ({ id, fresh: false, state: "ok" }));
    const pages = nocWorkingPages(rows, count);
    expect(pages[0]).toHaveLength(count);
    expect(pages).toHaveLength(Math.ceil(rows.length / count));
    expect(pages.flat()).toEqual(rows);
    expect(pages.every((page) => page.length <= count)).toBe(true);
  });
  it("includes every working station, even when its reading is older than the live window", () => {
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, fresh: true, state: "ok" })),
      { id: "stopped", fresh: true, state: "offline" },
      { id: "stale", fresh: false, state: "ok" },
    ];
    const pages = nocWorkingPages(rows);
    expect(pages.map((p) => p.length)).toEqual([4, 3]);
    expect(pages.flat().map((s) => s.id)).not.toContain("stopped");
    expect(pages.flat().map((s) => s.id)).toContain("stale");
  });
  it("splits every working station into groups of four without duplicates", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ id: i, fresh: true, state: "ok" }));
    const pages = nocWorkingPages(rows);
    expect(pages.map((p) => p.length)).toEqual([4, 4, 2]);
    expect(pages.flat()).toEqual(rows);
  });
});
