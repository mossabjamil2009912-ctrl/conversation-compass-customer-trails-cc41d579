import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ data: {} as { enabled?: boolean; expiresAt?: number; attempts?: number; retryAt?: number }, writes: 0 }));
vi.mock("@tanstack/react-start/server", () => ({
  setResponseHeader: vi.fn(),
  useSession: async () => ({ data: state.data, update: async (patch: typeof state.data) => { state.data = { ...state.data, ...patch }; }, clear: async () => { state.data = {}; } }),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const handler = (fn: (args: { data: unknown }) => unknown) => fn;
    return { handler, inputValidator: () => ({ handler }) };
  },
}));
vi.mock("@/lib/noc-presentation.server", () => ({ writeNocPresentation: async () => { state.writes++; return { ok: true }; } }));
import { nocEditingAllowed, nocPasswordMatches } from "@/lib/noc-edit.server";
import { unlockNocEditing, lockNocEditing } from "@/lib/noc-edit.functions";
import { saveNocPresentation } from "@/lib/noc-presentation.functions";
const invoke = (fn: unknown, data: object = {}) => (fn as (args: { data: object }) => Promise<unknown>)({ data });
beforeEach(() => {
  state.data = {}; state.writes = 0;
  vi.stubEnv("NOC_EDIT_SESSION_SECRET", "test-session-key-with-at-least-32-characters");
  vi.stubEnv("NOC_EDIT_PASSWORD", "test-owner-password");
});
it("requires a verified unexpired session, never just a client flag", () => {
  expect(nocEditingAllowed({}, 100)).toBe(false);
  expect(nocEditingAllowed({ enabled: true }, 100)).toBe(false);
  expect(nocEditingAllowed({ enabled: true, expiresAt: 100 }, 100)).toBe(false);
  expect(nocEditingAllowed({ enabled: false, expiresAt: 200 }, 100)).toBe(false);
  expect(nocEditingAllowed({ enabled: true, expiresAt: 200 }, 100)).toBe(true);
});
it("fails closed without a configured password and rejects incorrect values", () => {
  expect(nocPasswordMatches("test", undefined)).toBe(false);
  expect(nocPasswordMatches("wrong", "test-owner-password")).toBe(false);
  expect(nocPasswordMatches("test-owner-password", "test-owner-password")).toBe(true);
});
it("blocks direct appearance writes before unlocking and after locking", async () => {
  await expect(invoke(saveNocPresentation, { cardCount: 3 })).rejects.toThrow("فعّل مسؤول التعديل");
  expect(state.writes).toBe(0);
  await expect(invoke(unlockNocEditing, { password: "wrong" })).resolves.toMatchObject({ ok: false });
  expect(state.data.enabled).toBe(false);
  await expect(invoke(unlockNocEditing, { password: "test-owner-password" })).resolves.toMatchObject({ ok: true });
  await expect(invoke(saveNocPresentation, { cardCount: 3 })).resolves.toEqual({ ok: true });
  expect(state.writes).toBe(1);
  await invoke(lockNocEditing);
  await expect(invoke(saveNocPresentation, { cardCount: 3 })).rejects.toThrow("فعّل مسؤول التعديل");
  expect(state.writes).toBe(1);
});
it("temporarily stops repeated incorrect attempts", async () => {
  for (let i = 0; i < 5; i++) await invoke(unlockNocEditing, { password: "wrong" });
  await expect(invoke(unlockNocEditing, { password: "test-owner-password" })).resolves.toMatchObject({ ok: false, message: "محاولات كثيرة؛ انتظر دقيقة ثم أعد المحاولة" });
  expect(state.data.enabled).toBe(false);
});
