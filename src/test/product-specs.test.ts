import { describe, expect, it } from "vitest";
import { itemSpecifications, specificationQuestion } from "@/lib/product-specs";
import { parseCatalogRequest, pickCatalog } from "@/lib/catalog-pick";
import { libraryEntries } from "@/lib/catalog-library";

const items = [
  { key: "s50", name: "إنفرتر سوليس 50 كيلو", specs: ["الموديل: S6", "الكفاءة: 97.6%"] },
  { key: "s80", name: "إنفرتر سوليس 80 كيلو", specs: ["الموديل: S8"] },
  { key: "sun", name: "لوح سنتك 720 وات", specs: ["كفاءة اللوح: 23.2%", "ضمان: 30 سنة"] },
];
describe("exact item-list specifications", () => {
  it("returns every written spec unchanged for the requested product", () => {
    expect(itemSpecifications(items, "مواصفات سوليس 50")).toBe("**إنفرتر سوليس 50 كيلو**\n- الموديل: S6\n- الكفاءة: 97.6%");
  });
  it("asks which item when the brand has multiple models", () => {
    expect(itemSpecifications(items, "مواصفات سوليس")).toContain("إنفرتر سوليس 80 كيلو");
    expect(itemSpecifications(items, "مواصفات سوليس")).not.toContain("الكفاءة");
  });
  it("keeps a numeric answer on the specifications path", () => {
    const q = specificationQuestion("٥٠", "مواصفات سوليس");
    expect(q).not.toBeNull();
    expect(itemSpecifications(items, q!)).toContain("الكفاءة: 97.6%");
  });
  it("does not turn a new file request into specifications", () => {
    expect(specificationQuestion("اريد كتالوج سوليس 50", "مواصفات سوليس")).toBeNull();
  });
  it("never invents unavailable specifications", () => {
    expect(itemSpecifications(items, "مواصفات سوليس 100")).toContain("لا توجد مواصفات مسجلة");
    expect(itemSpecifications([{ key: "a", name: "سوليس 50", specs: [] }], "مواصفات سوليس 50")).toContain("لا توجد مواصفات مكتوبة");
  });
  it("supports other product brands outside the alias list", () => {
    expect(itemSpecifications([{ key: "a", name: "هواوي 50 كيلو", specs: ["قدرة: 50"] }], "مواصفات هواوي 50")).toContain("قدرة: 50");
  });
  it.each(["اريد كتالوج هيثيوم 16", "هات لي كتالوج هيثيوم ١٦", "أرسل كتالوج هيثيوم 16", "ممكن كتالوج هيثيوم 16"]) ("finds the actual 16 kWh catalog for %s", (text) => {
    const req = parseCatalogRequest(text)!;
    const result = pickCatalog(libraryEntries, req.brand, req.kw);
    expect(result.kind).toBe("one");
    if (result.kind === "one") expect(result.cat.title).toContain("MaxPower 16");
  });
});