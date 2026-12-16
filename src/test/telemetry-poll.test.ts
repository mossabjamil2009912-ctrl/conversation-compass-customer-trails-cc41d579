import { afterEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
const from = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db.server", () => ({ supabaseAdmin: { rpc, from } }));
afterEach(() => vi.clearAllMocks());
describe("fleet polling reservation", () => {
  it("skips duplicate polls before reading stations or contacting any provider", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const { pollAll } = await import("@/lib/telemetry/poll.server");
    await expect(pollAll()).resolves.toEqual({ systems: 0, ok: 0, failed: 0, skipped: true });
    expect(rpc).toHaveBeenCalledWith("reserve_telemetry_poll");
    expect(from).not.toHaveBeenCalled();
  });
  it("fails closed when the shared reservation cannot be checked", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    const { pollAll } = await import("@/lib/telemetry/poll.server");
    await expect(pollAll()).rejects.toThrow("حجز");
    expect(from).not.toHaveBeenCalled();
  });
});