import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { StationReport } from "@/components/monitoring/station/StationReport";
import type { StationOverview } from "@/lib/telemetry/solis.server";
const capture = vi.hoisted(() => ({ html: "", pdf: vi.fn(async () => new Uint8Array([1])) }));
vi.mock("@/components/HtmlZoomView", () => ({
  HtmlZoomView: ({ html }: { html: string }) => {
    capture.html = html;
    return null;
  },
}));
vi.mock("@/lib/dom-pdf", () => ({ cairoFontCss: () => "", vectorFlowPdf: capture.pdf }));
vi.mock("@/lib/use-back-layer", () => ({ useBackLayer: () => {} }));
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: "",
    getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }),
  } as unknown as CanvasRenderingContext2D);
  vi.stubGlobal("CSSStyleRule", class {});
});
afterEach(() => {
  cleanup();
  capture.html = "";
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const overview = (load: number | null): StationOverview => ({
  name: "محطة اختبار",
  address: "صنعاء",
  capacityKwp: null,
  state: 3,
  lat: null,
  lng: null,
  installDate: "",
  powerKw: load === null ? null : 0,
  loadKw: load,
  gridKw: load === null ? null : 0,
  batteryKw: load === null ? null : -load,
  soc: load === null ? null : 50,
  dayKwh: null,
  monthKwh: null,
  yearKwh: null,
  totalKwh: null,
  dayLoadKwh: null,
  dayGridBuyKwh: null,
  dayGridSellKwh: null,
  updatedAt: new Date().toISOString(),
  co2Ton: null,
  trees: null,
  currency: "",
  dayIncome: null,
  monthIncome: null,
  yearIncome: null,
  totalIncome: null,
  genKw: null,
  dayBatChargeKwh: null,
  dayBatDischargeKwh: null,
  batteryCapacityKwh: null,
});
async function status() {
  await waitFor(() => expect(capture.html).not.toBe(""));
  return new DOMParser()
    .parseFromString(capture.html, "text/html")
    .querySelector(".report-status b")?.textContent;
}
it("reports a supplied load as working despite a critical source alarm", async () => {
  render(
    <StationReport
      o={overview(6)}
      source="Deye Cloud"
      alarms={[{ message: "NO-Grid", level: 3 }]}
      alarmsKnown
      onClose={() => {}}
    />,
  );
  expect(await status()).toBe("تعمل");
});
it("reports entirely empty readings as stopped even with a recent timestamp", async () => {
  render(<StationReport o={overview(null)} alarms={[]} alarmsKnown onClose={() => {}} />);
  expect(await status()).toBe("متوقفة");
});
it("preserves an unsupplied critical alarm as alert", async () => {
  render(
    <StationReport
      o={overview(0)}
      alarms={[{ message: "fault", level: 3 }]}
      alarmsKnown
      onClose={() => {}}
    />,
  );
  expect(await status()).toBe("تنبيه");
});
