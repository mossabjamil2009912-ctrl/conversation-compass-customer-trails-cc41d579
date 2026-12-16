import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ patch: {} as Record<string, unknown>, id: "", calls: 0 }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    handler: (fn: unknown) => fn,
    inputValidator: (validate: (d: unknown) => unknown) => ({
      handler: (fn: (args: { data: unknown }) => unknown) => (args: { data: unknown }) =>
        fn({ data: validate(args.data) }),
    }),
  }),
}));
vi.mock("@/lib/customer-link.server", () => ({
  validCustomerSettingsPassword: (pw: string) => pw === "verified-staff",
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: {
    from: () => {
      state.calls++;
      const q = {
        update: (patch: Record<string, unknown>) => {
          state.patch = patch;
          return q;
        },
        eq: (_: string, id: string) => {
          state.id = id;
          return q;
        },
        select: () => q,
        maybeSingle: async () => ({ data: { id: state.id }, error: null }),
      };
      return q;
    },
  },
}));
import { adminRenameSystem } from "@/lib/monitoring.functions";
const invoke = async (data: object) =>
  (adminRenameSystem as unknown as (args: { data: object }) => Promise<unknown>)({ data });
const id = "667af24a-6de6-4916-88fc-b1447798adec";
beforeEach(() => {
  state.calls = 0;
  state.patch = {};
  state.id = "";
});
it("changes only the chosen station name, preserving its identity and links", async () => {
  await expect(invoke({ pw: "verified-staff", id, name: "  محطة جديدة  " })).resolves.toEqual({
    ok: true,
  });
  expect(state.patch).toEqual({ customer_name: "محطة جديدة" });
  expect(state.id).toBe(id);
});
it("rejects renaming without staff permission before accessing data", async () => {
  await expect(invoke({ pw: "", id, name: "محطة جديدة" })).rejects.toThrow("كلمة المرور غير صحيحة");
  expect(state.calls).toBe(0);
});
it("does not allow a blank station name", async () => {
  await expect(invoke({ pw: "verified-staff", id, name: "   " })).rejects.toThrow();
  expect(state.calls).toBe(0);
});
