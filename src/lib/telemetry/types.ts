export type Brand = "deye" | "solis" | "huawei";
export const stationBrand = (value: string): Brand => value === "huawei" ? "huawei" : value === "deye" ? "deye" : "solis";
export const brandLabel = (value: string): string => value === "huawei" ? "Huawei" : value === "deye" ? "Deye" : "Solis";
export const BRANDS: { id: Brand; label: string }[] = [
  { id: "deye", label: "Deye (Deye Cloud)" },
  { id: "solis", label: "Solis (Soliscloud)" },
  { id: "huawei", label: "Huawei (FusionSolar — تجريبي)" },
];
/** One live reading in a brand-neutral shape (kW, %, V). */
export type Reading = {
  ts: string;
  pvKw: number | null;
  loadKw: number | null;
  gridKw: number | null;
  soc: number | null;
  batteryV: number | null;
  /** Positive = charging, negative = discharging; null when the provider sends none. */
  batteryKw?: number | null;
  dayPvKwh: number | null;
  faults: string[];
};
