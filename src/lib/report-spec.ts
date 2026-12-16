import type { SystemSpec } from "./pvsyst-calc";
export type ReportLine = {
  key: string;
  name: string;
  qty: number;
  price?: number | undefined;
  category?: string | null | undefined;
  specs?: string[] | undefined;
};
export const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
const num = (s: string, re: RegExp) => {
  const m = digits(s).match(re);
  return m?.[1] ? parseFloat(m[1]) : 0;
};

/** Legacy preset lines may lack catalog keys; infer only clearly named equipment, never quantities. */
export function reportCategory(line: {
  name: string;
  category?: string | null | undefined;
}): string | null {
  if (line.category) return line.category;
  const name = line.name.trim();
  if (/^(?:إنفرتر|انفرتر|inverter)/i.test(name)) return "inverters";
  if (/^(?:الواح|ألواح|لوح|panel)/i.test(name)) return "panels";
  if (/^(?:بطارية|بطاريات|battery)/i.test(name)) return "batteries";
  return null;
}

export function specFromLines(lines: ReportLine[]): SystemSpec | null {
  const inv = lines.filter((l) => l.qty > 0 && reportCategory(l) === "inverters");
  const pv = lines.filter((l) => l.qty > 0 && reportCategory(l) === "panels");
  const bat = lines.filter((l) => l.qty > 0 && reportCategory(l) === "batteries");
  const kw = inv.length ? num(inv[0]!.name, /(\d+(?:\.\d+)?)\s*كيلو/) : 0;
  const panels = pv.reduce((a, l) => a + l.qty, 0);
  if (!kw || !panels) return null;
  return {
    kw,
    invCount: inv.reduce((a, l) => a + l.qty, 0) || 1,
    three: inv.some((l) => /_3P/.test(l.key) || /3\s*فاز/.test(l.name)),
    panels,
    panelW: num(pv[0]!.name, /(\d{3,4})\s*وات/) || 720,
    batKwh: bat.reduce((a, l) => a + l.qty * num(l.name, /(\d+(?:\.\d+)?)\s*كيلو/), 0),
  };
}
