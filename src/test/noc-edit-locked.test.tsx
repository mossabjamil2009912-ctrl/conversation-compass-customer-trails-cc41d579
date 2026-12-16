import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NocEditable } from "@/components/monitoring/NocEditable";
import { NocCityLabel } from "@/components/monitoring/NocCityLabel";
import { NocMapViewport } from "@/components/monitoring/NocMapViewport";
vi.mock("@/components/monitoring/NocEditAccess", () => ({ useNocEditAccess: () => ({ enabled: false }) }));
afterEach(() => { cleanup(); vi.useRealTimers(); });
it("keeps card detail clicks working but disables long press and keyboard editing", () => {
  vi.useFakeTimers(); const click = vi.fn(), change = vi.fn();
  render(<NocEditable name="بطاقة المحطة 1" onViewChange={change}><article><button onClick={click}>تفاصيل</button></article></NocEditable>);
  const card = screen.getByLabelText("بطاقة المحطة 1");
  fireEvent.pointerDown(card); act(() => vi.advanceTimersByTime(700)); fireEvent.pointerUp(card);
  fireEvent.keyDown(card, { key: "Enter" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "تفاصيل" }));
  expect(click).toHaveBeenCalledOnce(); expect(change).not.toHaveBeenCalled();
});
it("disables map movement, zoom and palette tools while preserving its appearance", () => {
  render(<NocMapViewport><span>صنعاء</span></NocMapViewport>);
  const map = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  fireEvent.keyDown(map, { key: "Enter" }); fireEvent.keyDown(map, { key: "ArrowRight" }); fireEvent.keyDown(map, { key: "+" }); fireEvent.wheel(map, { deltaY: -100 });
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({ transform: "translate(0px, 0px) scale(1)" });
});
it("prevents city-color editing by long press or keyboard", () => {
  vi.useFakeTimers(); const change = vi.fn();
  render(<NocCityLabel name="صنعاء" color="#ffffff" onColorChange={change} onEditingChange={() => {}} />);
  const label = screen.getByTestId("اسم المدينة");
  fireEvent.pointerDown(label); act(() => vi.advanceTimersByTime(700)); fireEvent.keyDown(label, { key: "Enter" });
  expect(screen.queryByRole("dialog")).toBeNull(); expect(change).not.toHaveBeenCalled();
});
