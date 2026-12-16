import { describe, expect, it } from "vitest";
import { activeAlerts, hasTelemetryMeasurement, isLoadSupplied } from "@/lib/telemetry/alerts";

const day = (pvKwh: number, expectedKwh: number | null = 20, emptyAt: string | null = null) => ({
  pvKwh,
  expectedKwh,
  emptyAt,
});
const noon = "2026-12-10T09:00:00Z"; // 12:00 Yemen

describe("monitoring alerts", () => {
  it("does not treat empty channels as measured telemetry, while preserving measured zero", () => {
    expect(hasTelemetryMeasurement(null, undefined, NaN, Infinity)).toBe(false);
    expect(hasTelemetryMeasurement(null, 0)).toBe(true);
  });
  it("does not raise a critical station alert when the load is still supplied despite a source fault", () => {
    expect(
      activeAlerts({ now: noon, lastSeen: noon, loadKw: 34.9, faults: ["NO-Grid"], days: [] }).has(
        "fault",
      ),
    ).toBe(false);
  });
  it("keeps faults visible when the load is not supplied", () => {
    expect(
      activeAlerts({ now: noon, lastSeen: noon, loadKw: 0, faults: ["F13"], days: [] }).has(
        "fault",
      ),
    ).toBe(true);
  });
  it("does not infer load supply from missing, invalid or stale measurements", () => {
    for (const load of [null, undefined, 0, -1, NaN, Infinity])
      expect(isLoadSupplied(load, noon, Date.parse(noon))).toBe(false);
    expect(isLoadSupplied(12.4, "2026-12-09T09:00:00Z", Date.parse(noon))).toBe(false);
    expect(isLoadSupplied(12.4, noon, Date.parse(noon))).toBe(true);
  });
  it("flags inverter faults", () => {
    expect(
      activeAlerts({ now: noon, lastSeen: noon, faults: ["F13"], days: [] }).has("fault"),
    ).toBe(true);
  });
  it("flags offline after more than 24 daylight hours only", () => {
    expect(
      activeAlerts({ now: noon, lastSeen: "2026-12-09T02:30:00Z", faults: [], days: [] }).has(
        "offline",
      ),
    ).toBe(true);
    expect(
      activeAlerts({ now: noon, lastSeen: "2026-12-09T09:30:00Z", faults: [], days: [] }).has(
        "offline",
      ),
    ).toBe(false);
    expect(
      activeAlerts({
        now: "2026-12-10T20:00:00Z",
        lastSeen: "2026-12-10T05:00:00Z",
        faults: [],
        days: [],
      }).has("offline"),
    ).toBe(false);
  });
  it("flags low output after 3 days below 80% of expected", () => {
    expect(
      activeAlerts({
        now: noon,
        lastSeen: noon,
        faults: [],
        days: [day(15), day(15), day(15)],
      }).has("low_output"),
    ).toBe(true);
    expect(
      activeAlerts({
        now: noon,
        lastSeen: noon,
        faults: [],
        days: [day(15), day(17), day(15)],
      }).has("low_output"),
    ).toBe(false);
    expect(
      activeAlerts({ now: noon, lastSeen: noon, faults: [], days: [day(15), day(15)] }).has(
        "low_output",
      ),
    ).toBe(false);
  });
  it("suggests a battery upgrade after 5 nights empty before 10 pm", () => {
    const early = day(20, 20, "2026-12-09T17:00:00Z"); // 20:00 Yemen
    const late = day(20, 20, "2026-12-09T19:30:00Z"); // 22:30 Yemen
    expect(
      activeAlerts({
        now: noon,
        lastSeen: noon,
        faults: [],
        days: [early, early, early, early, early],
      }).has("battery_upgrade"),
    ).toBe(true);
    expect(
      activeAlerts({
        now: noon,
        lastSeen: noon,
        faults: [],
        days: [early, early, late, early, early],
      }).has("battery_upgrade"),
    ).toBe(false);
  });
});
