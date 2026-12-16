import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { StationNameEditor } from "@/components/monitoring/StationNameEditor";

const save = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/monitoring.functions", () => ({ adminRenameSystem: save }));
vi.mock("@/lib/noc-edit.functions", () => ({ renameNocStation: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function show(pw = "") {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><StationNameEditor pw={pw} id="station-id" name="الاسم القديم" /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "تغيير اسم المحطة" }));
}
it("requires the staff password on a public screen and submits the chosen name", async () => {
  save.mockResolvedValue({ ok: true });
  show();
  const submit = screen.getByRole("button", { name: "حفظ اسم المحطة" });
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText("اسم المحطة"), { target: { value: " محطة جديدة " } });
  fireEvent.change(screen.getByLabelText("كلمة مرور المسؤول"), { target: { value: "verified-staff" } });
  fireEvent.click(submit);
  await waitFor(() => expect(save).toHaveBeenCalledWith({ data: { pw: "verified-staff", id: "station-id", name: "محطة جديدة" } }));
  expect(await screen.findByRole("status")).toHaveTextContent("تم حفظ اسم المحطة");
});
it("uses verified staff access without asking for the password again", async () => {
  save.mockResolvedValue({ ok: true });
  show("verified-staff");
  expect(screen.queryByLabelText("كلمة مرور المسؤول")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "حفظ اسم المحطة" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ data: { pw: "verified-staff", id: "station-id", name: "الاسم القديم" } }));
});
it("keeps the form open when the staff password is rejected", async () => {
  save.mockRejectedValue(new Error("كلمة المرور غير صحيحة"));
  show();
  fireEvent.change(screen.getByLabelText("كلمة مرور المسؤول"), { target: { value: "wrong" } });
  fireEvent.click(screen.getByRole("button", { name: "حفظ اسم المحطة" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("كلمة المرور غير صحيحة");
  expect(screen.getByLabelText("اسم المحطة")).toBeVisible();
});