import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gate = vi.hoisted(() => ({ assert: vi.fn(), pause: vi.fn() }));
vi.mock("@/lib/telemetry/deye-request-state.server", () => ({
  assertDeyeAvailable: gate.assert,
  pauseDeye: gate.pause,
}));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  gate.assert.mockResolvedValue(undefined);
  gate.pause.mockResolvedValue(undefined);
  for (const name of ["DEYE_APP_ID", "DEYE_APP_SECRET", "DEYE_EMAIL", "DEYE_PASSWORD"])
    vi.stubEnv(name, "test-only");
  vi.stubEnv("DEYE_EMAIL_2", "");
  vi.stubEnv("DEYE_PASSWORD_2", "");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Deye avoids retry storms", () => {
  it("keeps a valid token after throttling instead of logging in again", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ accessToken: "test-token", expiresIn: 3600 }))
      .mockResolvedValueOnce(Response.json({ success: false, msg: "too many requests" }))
      .mockResolvedValueOnce(Response.json({ success: true }));
    vi.stubGlobal("fetch", fetcher);
    const { deyeCall } = await import("@/lib/telemetry/deye.server");
    await expect(deyeCall("/latest", {}, "1")).rejects.toThrow("too many requests");
    expect(gate.pause).toHaveBeenCalledWith("1");
    await deyeCall("/latest", {}, "1");
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("/account/token"))).toHaveLength(1);
  });
  it("makes no external request while the stored cooldown is active", async () => {
    gate.assert.mockRejectedValue(new Error("cooldown"));
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const { deyeCall } = await import("@/lib/telemetry/deye.server");
    await expect(deyeCall("/latest", {}, "1")).rejects.toThrow("cooldown");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("does not repeatedly list accounts for stations with unknown ownership", async () => {
    vi.stubEnv("DEYE_EMAIL_2", "test-two");
    vi.stubEnv("DEYE_PASSWORD_2", "test-two");
    const fetcher = vi.fn().mockImplementation((url: string) => Promise.resolve(
      Response.json(url.includes("/account/token")
        ? { accessToken: "test-token", expiresIn: 3600 }
        : { success: true, stationList: [], total: 0 }),
    ));
    vi.stubGlobal("fetch", fetcher);
    const { deyeCall } = await import("@/lib/telemetry/deye.server");
    await expect(deyeCall("/latest", { stationId: 1 })).rejects.toThrow("المالك");
    await expect(deyeCall("/latest", { stationId: 2 })).rejects.toThrow("المالك");
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});