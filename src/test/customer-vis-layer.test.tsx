import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CustomerVisLayer } from "@/components/CustomerVisLayer";
import { visId } from "@/lib/customer-link";

const back = vi.hoisted(() => ({ active: false }));
vi.mock("@/lib/use-back-layer", () => ({ steppedBackRecently: () => back.active }));
afterEach(() => { cleanup(); back.active = false; vi.restoreAllMocks(); });
const hidden = new Set([visId("p", "اختر ماركة الإنفرتر:"), visId("b", "سوليس"), visId("p", "اختر نوع البطارية:"), visId("b", "بطارية أ")]);
function Journey() {
  const [step, setStep] = useState(0);
  return <CustomerVisLayer editing={false} hidden={hidden} onToggle={() => {}}>
    <section><h2>{step === 0 ? "اختر ماركة الإنفرتر:" : step === 1 ? "اختر قدرة الإنفرتر:" : step === 2 ? "اختر نوع البطارية:" : "النتيجة"}</h2>
      {step === 0 ? <><button onClick={() => setStep(9)}>سوليس</button><button onClick={() => setStep(1)}>دايا</button></>
        : step === 1 ? <button onClick={() => setStep(2)}>50 كيلو</button>
          : step === 2 ? <><button onClick={() => setStep(9)}>بطارية أ</button><button onClick={() => setStep(3)}>بطارية ب</button></>
            : <button onClick={() => setStep(0)}>إعادة الاختيار</button>}
    </section>
  </CustomerVisLayer>;
}
it("continues to capacity and battery results without leaving a reused page hidden, including revisits", async () => {
  render(<Journey />);
  await waitFor(() => expect(screen.getByRole("button", { name: "50 كيلو" })).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "50 كيلو" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "إعادة الاختيار" })).toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "إعادة الاختيار" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "50 كيلو" })).toBeVisible());
});
it("goes backward past hidden choices rather than selecting them again", async () => {
  back.active = true;
  const goBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
  render(<Journey />);
  await waitFor(() => expect(goBack).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("button", { name: "50 كيلو" })).toBeNull();
});
it("a new forward choice overrides the recent-Back marker immediately", async () => {
  render(<Journey />);
  await waitFor(() => expect(screen.getByRole("button", { name: "50 كيلو" })).toBeVisible());
  back.active = true;
  const goBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "50 كيلو" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "إعادة الاختيار" })).toBeVisible());
  expect(goBack).not.toHaveBeenCalled();
});