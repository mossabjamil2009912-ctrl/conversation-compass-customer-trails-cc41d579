import { render, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { nocSummary, type NocStation } from "@/lib/noc";
import { NocStationFlow } from "@/components/monitoring/NocStationFlow";

const now = Date.parse("2026-12-14T10:00:00Z");
const station: NocStation = {
  id: "one",
  name: "محطة",
  brand: "deye",
  seen: null,
  city: "",
  vital: false,
  alerts: [],
  reading: {
    ts: new Date(now - 60_000).toISOString(),
    pv_kw: 10,
    load_kw: 8,
    grid_kw: -2,
    soc: 65,
    battery_v: 48,
    day_pv_kwh: 30,
  },
};
afterEach(cleanup);
describe("NOC station energy flow from measured readings", () => {
  it("moves measured solar and load forward and imported grid toward the inverter", () => {
    const row = nocSummary([station], now).rows[0]!;
    const { container } = render(<NocStationFlow station={row} />);
    expect(container.querySelectorAll("circle.flow-particle animateMotion")).toHaveLength(6);
    for (const source of ["solar", "load", "grid"]) {
      expect(container.querySelectorAll(`circle.flow-particle-${source}`)).toHaveLength(2);
    }
    expect(container.querySelectorAll("circle.flow-particle-battery")).toHaveLength(0);
    expect(container.querySelectorAll(".noc-flow-arrow, .flow-direction-arrow, .flow-particle path")).toHaveLength(0);
    expect(container.querySelectorAll("circle.flow-particle animateMotion")[4]?.getAttribute("keyPoints")).toBe(
      "0;1",
    );
    expect(container.textContent).toContain("10 kW");
    expect(container.textContent).toContain("65%");
    expect(container.querySelector(".flow-battery-gauge")).not.toBeNull();
    expect(container.querySelector(".flow-inverter-art")).not.toBeNull();
  });
  it("reverses exported grid energy particles", () => {
    const row = nocSummary([{ ...station, reading: { ...station.reading!, grid_kw: 2 } }], now)
      .rows[0]!;
    const { container } = render(<NocStationFlow station={row} />);
    expect(container.querySelectorAll("circle.flow-particle animateMotion")[4]?.getAttribute("keyPoints")).toBe(
      "1;0",
    );
  });
  it("shows measured battery discharge flowing toward the inverter", () => {
    const row = nocSummary([{ ...station, reading: { ...station.reading!, battery_kw: -3 } }], now).rows[0]!;
    const { container } = render(<NocStationFlow station={row} />);
    expect(container.querySelectorAll("circle.flow-particle animateMotion")).toHaveLength(8);
    expect(container.querySelectorAll("circle.flow-particle animateMotion")[6]?.getAttribute("keyPoints")).toBe("1;0");
    expect(container.textContent).toContain("تفريغ");
  });
  it.each([null, { ...station.reading!, ts: new Date(now - 15 * 60_000).toISOString() }])(
    "never animates stale or missing readings",
    (reading) => {
      const row = nocSummary([{ ...station, reading }], now).rows[0]!;
      const { container } = render(<NocStationFlow station={row} />);
      expect(container.querySelectorAll("animateMotion")).toHaveLength(0);
      expect(container.textContent).toContain("حركة التدفق متوقفة");
      expect(container.textContent).not.toContain("65 %");
    },
  );
});
