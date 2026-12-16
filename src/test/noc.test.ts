import { describe, expect, it } from "vitest";
import { nocSummary, type NocStation } from "@/lib/noc";
const now = Date.parse("2026-12-14T10:00:00Z");
const station = (changes: Partial<NocStation> = {}): NocStation => ({
  id: "one",
  name: "محطة",
  brand: "deye",
  seen: new Date(now).toISOString(),
  city: "",
  vital: false,
  reading: {
    ts: new Date(now - 60_000).toISOString(),
    pv_kw: 1000,
    load_kw: 500,
    grid_kw: 0,
    soc: 50,
    battery_v: 48,
    day_pv_kwh: 3000,
  },
  alerts: [],
  ...changes,
});
describe("NOC measured fleet counters and vital alarms", () => {
  it("keeps PV and load power separate rather than double-counting", () => {
    const s = nocSummary([station(), station({ id: "two", brand: "solis" })], now);
    expect(s.pv).toBe(2000);
    expect(s.load).toBe(1000);
    expect(s.daily).toBe(6000);
  });
  it("excludes readings 15 minutes old from current power", () => {
    const s = station();
    s.reading!.ts = new Date(now - 15 * 60_000).toISOString();
    expect(nocSummary([s], now).pv).toBeNull();
    expect(nocSummary([s], now).load).toBeNull();
  });
  it("does not report missing readings as zero power or a vital outage", () => {
    const s = nocSummary(
      [
        station({
          reading: null,
          vital: true,
          alerts: [
            { id: "fault", kind: "fault", detail: null, opened_at: new Date(now).toISOString() },
          ],
        }),
      ],
      now,
    );
    expect(s.pv).toBeNull();
    expect(s.critical).toHaveLength(0);
  });
  it("does not alert on a vital load supplied by any source", () => {
    const s = nocSummary(
      [
        station({
          vital: true,
          alerts: [
            { id: "fault", kind: "fault", detail: null, opened_at: new Date(now).toISOString() },
          ],
        }),
      ],
      now,
    );
    expect(s.critical).toHaveLength(0);
    expect(s.working).toBe(1);
  });
  it("reports a recent critical alert only for an explicitly vital unsupplied station", () => {
    const s = station({
      vital: true,
      alerts: [
        { id: "fault", kind: "fault", detail: null, opened_at: new Date(now).toISOString() },
      ],
    });
    s.reading!.load_kw = 0;
    expect(nocSummary([s], now).critical).toHaveLength(1);
    expect(nocSummary([{ ...s, vital: false }], now).critical).toHaveLength(0);
  });
  it("does not include yesterday production or future timestamps", () => {
    const s = station();
    s.reading!.ts = "2026-12-13T20:59:00Z";
    expect(nocSummary([s], now).daily).toBeNull();
    s.reading!.ts = new Date(now + 60000).toISOString();
    expect(nocSummary([s], now).pv).toBeNull();
    expect(nocSummary([s], now).daily).toBeNull();
  });
  it("does not infer a hospital city or vital status from its name", () => {
    const s = nocSummary([station({ name: "مستشفى صنعاء" })], now).rows[0]!;
    expect(s.city).toBe("");
    expect(s.vital).toBe(false);
  });
  it("uses measured zero and alphabetical station order", () => {
    const s = station({ name: "ب" });
    s.reading!.pv_kw = 0;
    const summary = nocSummary([s, station({ id: "two", name: "أ" })], now);
    expect(summary.rows.map((s) => s.name)).toEqual(["أ", "ب"]);
    expect(nocSummary([s], now).pv).toBe(0);
  });
});
