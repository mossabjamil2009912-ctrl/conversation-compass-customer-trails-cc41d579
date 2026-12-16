import type { Reading } from "./types";
export type HuaweiRow = Record<string, unknown>;
export const huaweiObject = (v: unknown): HuaweiRow => v && typeof v === "object" && !Array.isArray(v) ? v as HuaweiRow : {};
export function huaweiNumber(v: unknown, unit = ""): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const m = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([^\s]*)\s*$/.exec(v);
  if (!m) return null;
  const suffix = (m[2] ?? "").toLowerCase();
  if (suffix && suffix !== unit.toLowerCase() && !(unit === "kW" && suffix === "w")) return null;
  return Number(m[1]) / (unit === "kW" && suffix === "w" ? 1000 : 1);
}
export function huaweiTimestamp(v: unknown): string {
  if (v == null || v === "") return "";
  const n = typeof v === "number" || /^\d+$/.test(String(v)) ? Number(v) : null;
  const t = n == null ? Date.parse(String(v)) : n < 1e12 ? n * 1000 : n;
  return Number.isFinite(t) ? new Date(t).toISOString() : "";
}
export function huaweiReadingFromFlow(payload: unknown, collectedAt: unknown): Reading {
  const data = huaweiObject(huaweiObject(payload)["data"]);
  const flow = huaweiObject(data["flow"]);
  const nodes = Array.isArray(flow["nodes"]) ? flow["nodes"].map(huaweiObject) : [];
  const power = (name: string) => huaweiNumber(huaweiObject(nodes.find(n => n["name"] === name)?.["description"])["value"], "kW");
  const battery = nodes.find(n => n["name"] === "neteco.pvms.devTypeLangKey.energy_store" || huaweiObject(n["description"])["label"] === "neteco.pvms.devTypeLangKey.energy_store");
  const tips = huaweiObject(battery?.["deviceTips"]);
  return {
    ts: huaweiTimestamp(data["collectTime"] ?? collectedAt),
    pvKw: power("neteco.pvms.devTypeLangKey.string"),
    loadKw: power("neteco.pvms.KPI.kpiView.electricalLoad"),
    // Unsigned flow descriptions cannot establish import/export direction.
    gridKw: null, batteryKw: null,
    soc: huaweiNumber(tips["SOC"], "%"), batteryV: null, dayPvKwh: null, faults: [],
  };
}
