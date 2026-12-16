import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ calls: 0, enabled: false }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: (fn: unknown) => fn }) }),
}));
vi.mock("@/lib/customer-link.server", () => ({
  validCustomerSettingsPassword: (pw: string) => pw === "verified-staff",
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: {
    from: () => {
      state.calls++;
      throw new Error("DB reached");
    },
  },
}));
vi.mock("@/lib/noc-edit.server", () => ({ requireNocEditor: async () => { if (!state.enabled) throw new Error("فعّل مسؤول التعديل من الإعدادات أولاً"); } }));
import { getNoc, saveNocMetadata } from "@/lib/noc.functions";
const invoke = (fn: unknown, data: object) =>
  (fn as (args: { data: object }) => Promise<unknown>)({ data });
beforeEach(() => {
  state.calls = 0;
  state.enabled = false;
});
it.each([getNoc])("opens the NOC without any password", async (fn) => {
  await expect(invoke(fn, {})).rejects.toThrow("DB reached");
  expect(state.calls).toBe(1);
});

it("rejects classification changes until editor activation", async () => {
  await expect(invoke(saveNocMetadata, {})).rejects.toThrow("فعّل مسؤول التعديل");
  expect(state.calls).toBe(0);
  state.enabled = true;
  await expect(invoke(saveNocMetadata, {})).rejects.toThrow("DB reached");
  expect(state.calls).toBe(1);
});
