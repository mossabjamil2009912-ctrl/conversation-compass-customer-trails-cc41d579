import { describe, it, expect } from "vitest";
import { specFromLines, reportCategory } from "@/lib/report-spec";
import { itemsFromLines } from "@/lib/report-items";
describe("quote-derived studies for legacy small residential presets", () => {
  const lines = [
    { key: "bot_r6_0", name: "الواح طاقة شمسية ماركة سنتك قدرة اللوح: 720 وات", qty: 4 },
    { key: "bot_r6_1", name: "إنفرتر هايبرد ليو باور 6.2 كيلو سنجل فاز 48 فولت", qty: 1 },
    { key: "BAT_UF5000", name: "بطارية ليثيوم بايلونتك 5.12 كيلو", qty: 1 },
    { key: "bot_r6_3", name: "استند منظومة ليثيوم 6 كيلو مع لوحة الحماية", qty: 1 },
  ];
  it("keeps actual inverter, panel and battery quantities without requiring mapped catalog keys", () => {
    expect(specFromLines(lines)).toEqual({
      kw: 6.2,
      invCount: 1,
      three: false,
      panels: 4,
      panelW: 720,
      batKwh: 5.12,
    });
    const items = itemsFromLines(lines);
    expect(items.inverter?.qty).toBe(1);
    expect(items.battery?.qty).toBe(1);
    expect(items.panel?.brand).toBe("Suntech");
  });
  it("does not invent equipment for zero quantities or classify a stand as an inverter", () => {
    expect(specFromLines(lines.map((l) => ({ ...l, qty: 0 })))).toBeNull();
    expect(reportCategory(lines[3]!)).toBeNull();
    expect(reportCategory({ name: lines[1]!.name, category: "ac_panels" })).toBe("ac_panels");
  });
});
