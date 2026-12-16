import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  rows: new Map<string, Record<string, unknown>>(),
  calls: [] as string[],
  reading: null as { system_id: string; load_kw: number; ts: string } | null,
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let changes: Record<string, unknown> | null = null;
      const filters: ((r: Record<string, unknown>) => boolean)[] = [];
      const run = () => {
        if (table === "monitored_systems")
          return [
            {
              customer_phone: "+967770000001",
              active: true,
              sms_alerts: true,
              weekly_report: true,
            },
          ];
        if (table === "system_readings")
          return state.reading ? [state.reading].filter((r) => filters.every((f) => f(r))) : [];
        const rows = [...state.rows.values()].filter((r) => filters.every((f) => f(r)));
        if (changes) for (const r of rows) Object.assign(r, changes);
        return rows;
      };
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (k: string, v: unknown) => {
          filters.push((r) => r[k] === v);
          return q;
        },
        lt: (k: string, v: unknown) => {
          filters.push((r) => String(r[k]) < String(v));
          return q;
        },
        lte: (k: string, v: unknown) => {
          filters.push((r) => String(r[k]) <= String(v));
          return q;
        },
        update: (v: Record<string, unknown>) => {
          changes = v;
          return q;
        },
        upsert: async (v: Record<string, unknown>, options: { ignoreDuplicates: boolean }) => {
          const event = String(v["event_key"]);
          state.calls.push(event);
          if (!state.rows.has(event) || !options.ignoreDuplicates)
            state.rows.set(event, {
              id: "sms-1",
              status: "pending",
              attempts: 0,
              next_attempt_at: "2026-01-01",
              ...v,
            });
          return { error: null };
        },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        then: (resolve: (r: unknown) => unknown) =>
          Promise.resolve({ data: run(), error: null }).then(resolve),
      };
      return q;
    },
  },
}));
import { queueCriticalSms, deliverStationSms } from "@/lib/telemetry/customer-sms.server";
const system = {
  id: "system",
  customer_phone: "+967770000001",
  customer_name: "station",
  sms_alerts: true,
  weekly_report: true,
};
beforeEach(() => {
  state.rows.clear();
  state.calls.length = 0;
  state.reading = null;
  vi.stubEnv("QUICKCONNECT_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response('{"success":true}', { status: 200 })),
  );
});
it("one open fault produces one customer SMS across repeated checks", async () => {
  await queueCriticalSms(system, "fault", "alert-1");
  await queueCriticalSms(system, "fault", "alert-1");
  expect(state.rows.size).toBe(1);
  const first = await deliverStationSms();
  const second = await deliverStationSms();
  expect(first.sent).toBe(1);
  expect(second.sent).toBe(0);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.mocked(fetch).mock.calls[0]?.[1]?.headers).toMatchObject({
    "Idempotency-Key": "sms-1",
  });
});
it("a provider failure stays pending and retries with the same message identity", async () => {
  await queueCriticalSms(system, "fault", "alert-1");
  vi.mocked(fetch).mockResolvedValueOnce(new Response("unavailable", { status: 503 }));
  expect((await deliverStationSms()).failed).toBe(1);
  const row = [...state.rows.values()][0];
  expect(row?.["status"]).toBe("pending");
  if (!row) throw new Error("Missing queued SMS");
  row["next_attempt_at"] = "2026-01-01";
  expect((await deliverStationSms()).sent).toBe(1);
  expect(vi.mocked(fetch).mock.calls[1]?.[1]?.headers).toMatchObject({
    "Idempotency-Key": "sms-1",
  });
});
it("no messages are created for an unlinked or opted-out station", async () => {
  await queueCriticalSms({ ...system, customer_phone: "" }, "fault", "a");
  await queueCriticalSms({ ...system, sms_alerts: false }, "fault", "a");
  expect(state.rows.size).toBe(0);
});
it("new critical SMS is eligible immediately rather than waiting for the next poll", async () => {
  await queueCriticalSms(system, "fault", "immediate-alert");
  const row = [...state.rows.values()][0];
  expect(Date.parse(String(row?.["next_attempt_at"]))).toBeLessThanOrEqual(Date.now());
});
it("does not queue critical messages while electricity still reaches the load", async () => {
  state.reading = { system_id: "system", load_kw: 12.4, ts: new Date().toISOString() };
  await queueCriticalSms(system, "fault", "grid-loss");
  expect(state.rows.size).toBe(0);
});
it("cancels pending critical messages when load supply recovers without changing sent messages", async () => {
  await queueCriticalSms(system, "fault", "grid-loss");
  state.rows.set("sent", {
    id: "already-sent",
    status: "sent",
    kind: "critical",
    system_id: "system",
    attempts: 1,
    next_attempt_at: "2026-01-01",
  });
  state.reading = { system_id: "system", load_kw: 34.9, ts: new Date().toISOString() };
  expect((await deliverStationSms()).sent).toBe(0);
  expect(state.rows.get("alert:grid-loss:+967770000001")?.["status"]).toBe("cancelled");
  expect(state.rows.get("sent")?.["status"]).toBe("sent");
  expect(fetch).not.toHaveBeenCalled();
});
