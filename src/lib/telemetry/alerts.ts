// Pure alert rules for monitored systems (Yemen time, UTC+3).
export type AlertKind = "fault" | "offline" | "low_output" | "battery_upgrade";
export const ALERT_LABELS: Record<AlertKind, string> = {
  fault: "عطل في الإنفرتر",
  offline: "المنظومة غير متصلة",
  low_output: "الإنتاج أقل من المتوقع — يُقترح تنظيف الألواح",
  battery_upgrade: "البطارية تنفد مبكراً — فرصة لزيادة سعة التخزين",
};
export const OFFLINE_HOURS = 24;
/** A successful request with only null channels is not a measurement; zero is measured. */
export function hasTelemetryMeasurement(...values: (number | null | undefined)[]): boolean {
  return values.some((value) => value != null && Number.isFinite(value));
}
/** Only a recent, positive load measurement proves that electricity reaches the load. */
export function isLoadSupplied(
  loadKw: number | null | undefined,
  ts: string | null | undefined,
  now = Date.now(),
): boolean {
  if (loadKw == null || !Number.isFinite(loadKw) || loadKw <= 0 || !ts) return false;
  const age = now - Date.parse(ts);
  return Number.isFinite(age) && age >= 0 && age < OFFLINE_HOURS * 3.6e6;
}
export const LOW_OUTPUT_RATIO = 0.8;
export const LOW_OUTPUT_DAYS = 3;
export const EARLY_EMPTY_HOUR = 22;
export const EARLY_EMPTY_DAYS = 5;

const TZ_OFFSET_H = 3;
export const localHour = (iso: string) => (new Date(iso).getUTCHours() + TZ_OFFSET_H) % 24;
export const isDaylight = (iso: string) => {
  const h = localHour(iso);
  return h >= 7 && h < 17;
};

export type AlertInput = {
  now: string;
  lastSeen: string | null;
  loadKw?: number | null;
  faults: string[];
  /** Most recent first, completed days only. */
  days: { pvKwh: number; expectedKwh: number | null; emptyAt: string | null }[];
};

export function activeAlerts(i: AlertInput): Map<AlertKind, string> {
  const out = new Map<AlertKind, string>();
  const supplied = isLoadSupplied(i.loadKw, i.lastSeen, Date.parse(i.now));
  if (!supplied && i.faults.length) out.set("fault", i.faults.join("، "));
  const offH = i.lastSeen ? (Date.parse(i.now) - Date.parse(i.lastSeen)) / 3.6e6 : Infinity;
  if (!supplied && isDaylight(i.now) && offH > OFFLINE_HOURS)
    out.set("offline", i.lastSeen ? `آخر اتصال قبل ${Math.round(offH)} ساعة` : "لم يصل أي اتصال");
  const low = i.days.slice(0, LOW_OUTPUT_DAYS);
  if (
    low.length === LOW_OUTPUT_DAYS &&
    low.every(
      (d) =>
        d.expectedKwh != null && d.expectedKwh > 0 && d.pvKwh < d.expectedKwh * LOW_OUTPUT_RATIO,
    )
  ) {
    const pct = Math.round(
      100 *
        (1 -
          low.reduce((s, d) => s + d.pvKwh, 0) / low.reduce((s, d) => s + (d.expectedKwh ?? 0), 0)),
    );
    out.set("low_output", `أقل من المتوقع بـ ${pct}٪ لثلاثة أيام`);
  }
  const bat = i.days.slice(0, EARLY_EMPTY_DAYS);
  if (
    bat.length === EARLY_EMPTY_DAYS &&
    bat.every((d) => {
      if (!d.emptyAt) return false;
      const h = localHour(d.emptyAt);
      return h >= 17 && h < EARLY_EMPTY_HOUR;
    })
  )
    out.set("battery_upgrade", "نفدت البطارية قبل العاشرة مساءً خمسة أيام متتالية");
  return out;
}

/** Battery counts as empty at this charge level. */
export const EMPTY_SOC = 20;

/** Red alerts stop the system and notify the customer; the rest are orange, informational only. */
export const isCriticalAlert = (kind: string) => kind === "fault" || kind === "offline";

export type StationReading = {
  load_kw?: number | null;
  ts: string;
  pv_kw?: number | null;
  grid_kw?: number | null;
  battery_kw?: number | null;
  gen_kw?: number | null;
  soc?: number | null;
  battery_v?: number | null;
  day_pv_kwh?: number | null;
};

/** Measured power activity, never inferred from battery charge or historical energy. */
export function hasEnergyActivity(
  reading: StationReading | null | undefined,
  now = Date.now(),
): boolean {
  if (!reading) return false;
  const age = now - Date.parse(reading.ts);
  if (!Number.isFinite(age) || age < 0 || age >= OFFLINE_HOURS * 3.6e6) return false;
  const positive = (v: number | null | undefined) => v != null && Number.isFinite(v) && v > 0;
  const bidirectional = (v: number | null | undefined) =>
    v != null && Number.isFinite(v) && v !== 0;
  return (
    positive(reading.pv_kw) ||
    positive(reading.load_kw) ||
    positive(reading.gen_kw) ||
    bidirectional(reading.grid_kw) ||
    bidirectional(reading.battery_kw)
  );
}

/** Shared classification: power activity + dated reading; supplied loads override source faults. */
export function stationState(
  reading: StationReading | null | undefined,
  _seen: string | null,
  critical: boolean,
  now = Date.now(),
): "ok" | "alert" | "offline" {
  if (isLoadSupplied(reading?.load_kw, reading?.ts, now)) return "ok";
  if (
    reading &&
    !hasTelemetryMeasurement(
      reading.pv_kw,
      reading.load_kw,
      reading.grid_kw,
      reading.battery_kw,
      reading.gen_kw,
      reading.soc,
      reading.battery_v,
      reading.day_pv_kwh,
    )
  )
    return "offline";
  if (critical) return "alert";
  return hasEnergyActivity(reading, now) ? "ok" : "offline";
}
