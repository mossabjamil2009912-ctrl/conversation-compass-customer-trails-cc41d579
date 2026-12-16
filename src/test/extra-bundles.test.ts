import { describe, expect, it } from "vitest";
import { extraBundles, offersExtras, withWizardGrounding } from "@/lib/extra-bundles";

const items = [
  {
    key: "EXT_GND_SET",
    name: "g",
    unit: null,
    price: 100,
    category: "grounding",
    specs: [],
    auto_rules: { base_qty: 1 },
  },
  {
    key: "EXT_GND_CABLE_10",
    name: "c",
    unit: "متر",
    price: 2.5,
    category: "grounding",
    specs: [],
    auto_rules: { base_qty: 20 },
  },
  {
    key: "EXT_LP_CABLE_25",
    name: "l",
    unit: "متر",
    price: 6.5,
    category: "lightning",
    specs: [],
    auto_rules: { base_qty: 20 },
  },
  { key: "EXT_MOUNT_SH1", name: "m", unit: "لوح", price: 20, category: "panel_mounts", specs: [] },
];
const qty = (inv: number) =>
  extraBundles({ gnd: true, lp: true, mount: null }, inv, 0, items).find(
    (l) => l.key === "EXT_GND_CABLE_10",
  )!.qty;

describe("extra bundles", () => {
  const inverter = { key: "INV_DEYE_50K_3P_HV", qty: 2, name: "inverter", price: 1000, unit: null, specs: [] };
  it.each(["customer", "user"])("includes grounding automatically in the %s wizard, exactly once", () => {
    const once = withWizardGrounding([inverter], true, items);
    const twice = withWizardGrounding(once, true, items);
    expect(twice.filter((l) => l.key === "EXT_GND_SET")).toHaveLength(1);
    expect(twice.find((l) => l.key === "EXT_GND_CABLE_10")?.qty).toBe(40);
    expect(twice.reduce((n, l) => n + l.price * l.qty, 0)).toBe(2300);
    expect(twice.some((l) => l.key === "EXT_LP_CABLE_25")).toBe(false);
  });
  it("keeps manual quotes and noneligible inverters unchanged", () => {
    expect(withWizardGrounding([inverter], false, items)).toEqual([inverter]);
    const small = { ...inverter, key: "INV_DEYE_16K_3P" };
    expect(withWizardGrounding([small], true, items)).toEqual([small]);
  });
  it("grounding/lightning: ×1 for 1, ×2 for 2, ×4 for 3 or 4 inverters", () => {
    expect([qty(1), qty(2), qty(3), qty(4)]).toEqual([20, 40, 80, 80]);
  });
  it("panel mounts follow the panel count", () => {
    expect(
      extraBundles({ gnd: false, lp: false, mount: "EXT_MOUNT_SH1" }, 2, 36, items),
    ).toMatchObject([{ key: "EXT_MOUNT_SH1", qty: 36 }]);
  });
  it("offered only for HV or 20 kW inverters", () => {
    expect(offersExtras([{ key: "INV_DEYE_30K_3P_HV" }])).toBe(true);
    expect(offersExtras([{ key: "INV_DEYE_20K_3P" }])).toBe(true);
    expect(offersExtras([{ key: "INV_DEYE_16K_3P" }])).toBe(false);
  });
});
