import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SystemDashboard } from "@/components/monitoring/SystemDashboard";
import { PowerFlow } from "@/components/monitoring/station/PowerFlow";

afterEach(cleanup);

it("empty telemetry does not make the customer dashboard operational", () => {
  render(
    <SystemDashboard
      id="rayyan"
      tariff={0}
      expected={null}
      data={{
        latest: [
          {
            system_id: "rayyan",
            ts: new Date().toISOString(),
            load_kw: null,
            grid_kw: null,
            pv_kw: null,
            soc: null,
            day_pv_kwh: null,
          },
        ],
        days: [],
        alerts: [],
      }}
    />,
  );
  expect(screen.queryByText("المنظومة تعمل")).toBeNull();
  expect(screen.getByText("بانتظار الاتصال")).toBeTruthy();
});

it("the customer dashboard treats a supplied load as working despite a source fault", () => {
  render(
    <SystemDashboard
      id="station"
      tariff={0}
      expected={null}
      data={{
        latest: [
          {
            system_id: "station",
            ts: new Date().toISOString(),
            load_kw: 12.4,
            grid_kw: 0,
            pv_kw: 0,
            soc: 50,
            day_pv_kwh: 0,
          },
        ],
        days: [],
        alerts: [{ id: "source-fault", system_id: "station", kind: "fault", detail: "NO-Grid" }],
      }}
    />,
  );
  expect(screen.getByText("المنظومة تعمل")).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("the power-flow view identifies an inverter supplying the load as working", () => {
  render(
    <PowerFlow
      loadKw={34.9}
      gridKw={0}
      pvKw={0}
      batteryKw={-34.9}
      genKw={null}
      soc={50}
      updatedAt={new Date().toISOString()}
      state={3}
      alarm={{ message: "NO-Grid", level: 3 }}
      alarmsKnown
    />,
  );
  expect(screen.getByText("يعمل")).toBeTruthy();
  expect(screen.queryByText("تنبيه تشغيلي")).toBeNull();
  expect(screen.getByText("NO-Grid")).toBeTruthy();
});
