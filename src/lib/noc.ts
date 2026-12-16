import {
  hasTelemetryMeasurement,
  isCriticalAlert,
  isLoadSupplied,
  stationState,
} from "./telemetry/alerts";
export type NocReading = {
  ts: string;
  pv_kw: number | null;
  load_kw: number | null;
  grid_kw: number | null;
  soc: number | null;
  battery_v: number | null;
  battery_kw?: number | null;
  day_pv_kwh: number | null;
};
export type NocStation = {
  id: string;
  name: string;
  brand: string;
  seen: string | null;
  city: string;
  vital: boolean;
  hidden?: boolean;
  reading: NocReading | null;
  alerts: { id: string; kind: string; detail: string | null; opened_at: string }[];
};
export const NOC_FRESH_MS = 15 * 60_000;
export function nocSummary(stations: NocStation[], now: number) {
  const day = new Date(now + 3 * 3600_000).toISOString().slice(0, 10);
  const rows = stations
    .map((s) => {
      const r = s.reading,
        stamp = r ? Date.parse(r.ts) : NaN;
      const measured =
        !!r &&
        hasTelemetryMeasurement(r.pv_kw, r.load_kw, r.grid_kw, r.soc, r.battery_v, r.day_pv_kwh);
      const fresh = measured && now >= stamp && now - stamp < NOC_FRESH_MS;
      const alerts = s.alerts.filter(
        (a) => !isCriticalAlert(a.kind) || !isLoadSupplied(r?.load_kw, r?.ts, now),
      );
      return {
        ...s,
        alerts,
        fresh,
        state: stationState(
          r,
          s.seen,
          alerts.some((a) => isCriticalAlert(a.kind)),
          now,
        ),
        critical: s.vital && fresh && alerts.some((a) => isCriticalAlert(a.kind)),
        pv: fresh && r?.pv_kw != null && Number.isFinite(r.pv_kw) ? Math.max(0, r.pv_kw) : null,
        load:
          fresh && r?.load_kw != null && Number.isFinite(r.load_kw) ? Math.max(0, r.load_kw) : null,
        daily:
          measured &&
          stamp <= now &&
          new Date(stamp + 3 * 3600_000).toISOString().slice(0, 10) === day &&
          r?.day_pv_kwh != null &&
          Number.isFinite(r.day_pv_kwh)
            ? Math.max(0, r.day_pv_kwh)
            : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ar", { numeric: true }));
  const sum = (values: (number | null)[]) =>
    values.some((v) => v != null) ? values.reduce<number>((total, v) => total + (v ?? 0), 0) : null;
  return {
    rows,
    pv: sum(rows.map((r) => r.pv)),
    load: sum(rows.map((r) => r.load)),
    daily: sum(rows.map((r) => r.daily)),
    fresh: rows.filter((r) => r.fresh).length,
    working: rows.filter((r) => r.state === "ok").length,
    critical: rows.filter((r) => r.critical),
  };
}

/** Include every station classified as working; freshness only governs live measurements. */
export function nocWorkingPages<T extends { fresh: boolean; state: string; hidden?: boolean }>(
  rows: T[],
  size = 4,
) {
  const working = rows.filter((s) => s.state === "ok" && !s.hidden);
  const pages: T[][] = [];
  for (let i = 0; i < working.length; i += size) pages.push(working.slice(i, i + size));
  return pages;
}
