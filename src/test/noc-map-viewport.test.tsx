import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { NocMapViewport } from "@/components/monitoring/NocMapViewport";
vi.mock("@/components/monitoring/NocEditAccess", () => ({ useNocEditAccess: () => ({ enabled: true }) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it("accepts arbitrary terrain colors independently of station-point colors", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  fireEvent.keyDown(screen.getByRole("region", { name: "تحريك خريطة اليمن" }), { key: "Enter" });
  fireEvent.change(screen.getByLabelText("أي لون للخريطة"), { target: { value: "#8537ab" } });
  expect(screen.getByLabelText("خريطة المدن")).toHaveAttribute("data-map-palette", "custom");
  expect(screen.getByLabelText("خريطة المدن").style.getPropertyValue("--noc-map-color")).toBe(
    "#8537ab",
  );
  expect(screen.getByLabelText("خريطة المدن")).toHaveAttribute("data-point-color", "red");
});
it("anchors normalized wheel zoom at the cursor and prevents page scrolling", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  Object.defineProperty(region, "offsetWidth", { value: 500 });
  Object.defineProperty(region, "offsetHeight", { value: 300 });
  vi.spyOn(region, "getBoundingClientRect").mockReturnValue({
    left: 0,
    top: 0,
    width: 500,
    height: 300,
    right: 500,
    bottom: 300,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  const event = new WheelEvent("wheel", {
    deltaY: -100,
    clientX: 400,
    clientY: 150,
    bubbles: true,
    cancelable: true,
  });
  act(() => region.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(true);
  expect(screen.getByTestId("noc-map-layer").style.transform).toContain(
    `translate(${150 - 150 * Math.exp(0.15)}px, 0px) scale(${Math.exp(0.15)})`,
  );
});
it("zooms within limits and resets the map", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  fireEvent.keyDown(screen.getByRole("region", { name: "تحريك خريطة اليمن" }), { key: "Enter" });
  const plus = screen.getByRole("button", { name: "تكبير الخريطة" });
  for (let i = 0; i < 12; i++) fireEvent.click(plus);
  expect(screen.getByLabelText("نسبة تكبير الخريطة")).toHaveTextContent("300%");
  expect(plus).toBeDisabled();
  const minus = screen.getByRole("button", { name: "تصغير الخريطة" });
  for (let i = 0; i < 12; i++) fireEvent.click(minus);
  expect(screen.getByLabelText("نسبة تكبير الخريطة")).toHaveTextContent("75%");
  expect(minus).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "إعادة ضبط الخريطة" }));
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});
it("opens tools only after a stationary long press and allows hiding them", () => {
  vi.useFakeTimers();
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  region.setPointerCapture = vi.fn();
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
  fireEvent.pointerDown(region, { pointerId: 1, clientX: 20, clientY: 20 });
  act(() => vi.advanceTimersByTime(599));
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("button", { name: "تكبير الخريطة" })).toBeVisible();
  fireEvent.pointerUp(region, { pointerId: 1 });
  fireEvent.click(screen.getByRole("button", { name: "إخفاء أدوات الخريطة" }));
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.pointerDown(region, { pointerId: 2, clientX: 20, clientY: 20 });
  fireEvent.pointerUp(region, { pointerId: 2 });
  act(() => vi.advanceTimersByTime(600));
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
});
it("moves with keyboard and resets both position and zoom", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  Object.defineProperty(region, "offsetWidth", { value: 500 });
  Object.defineProperty(region, "offsetHeight", { value: 300 });
  fireEvent.keyDown(region, { key: "ArrowRight" });
  fireEvent.keyDown(region, { key: "ArrowUp" });
  fireEvent.keyDown(region, { key: "+" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(20px, -20px) scale(1.25)",
  });
  fireEvent.keyDown(region, { key: "Home" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});
it("allows moving beyond the original map width and height", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  Object.defineProperty(region, "offsetWidth", { value: 100 });
  Object.defineProperty(region, "offsetHeight", { value: 60 });
  for (let i = 0; i < 12; i++) {
    fireEvent.keyDown(region, { key: "ArrowRight" });
    fireEvent.keyDown(region, { key: "ArrowUp" });
  }
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(240px, -240px) scale(1)",
  });
  fireEvent.keyDown(region, { key: "Home" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});

