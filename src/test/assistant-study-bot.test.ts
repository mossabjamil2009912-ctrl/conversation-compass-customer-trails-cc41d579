import { describe, it, expect, vi } from "vitest";
import { studyBotAction } from "@/lib/assistant-study-bot.server";
import { Route } from "@/routes/api/public/assistant-study";
function database(initial: Record<string, unknown>) {
  const row = {
    code: "ACT-ABCDEFGH23",
    storage_path: "assistant/file.pdf",
    ready: true,
    recipient: null,
    inbound_id: null,
    send_after: null,
    status: "awaiting_code",
    ...initial,
  };
  const sign = vi.fn(async () => ({
    data: { signedUrl: "https://example.test/private" },
    error: null,
  }));
  const db = {
    from: () => {
      let patch: Record<string, unknown> | null = null;
      const filters: [string, unknown][] = [];
      const q = {
        select: () => q,
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return q;
        },
        is: (key: string, value: unknown) => {
          filters.push([key, value]);
          return q;
        },
        update: (v: Record<string, unknown>) => {
          patch = v;
          return q;
        },
        single: async () => ({ data: row, error: null }),
        then: (resolve: (x: unknown) => void) => {
          const ok = filters.every(([k, v]) => row[k as keyof typeof row] === v);
          if (ok && patch) Object.assign(row, patch);
          return Promise.resolve(resolve({ data: ok ? [row] : [], error: null }));
        },
      };
      return q;
    },
    storage: { from: () => ({ createSignedUrl: sign }) },
  };
  return { row, sign, db: db as unknown as Parameters<typeof studyBotAction>[0] };
}
const input = { code: "ACT-ABCDEFGH23", phone: "785111222", inboundId: "inbound-1" };
describe("private study code delivery", () => {
  it("requires bot authentication", async () => {
    const handlers = Route.options.server?.handlers;
    if (!handlers || typeof handlers === "function" || typeof handlers.POST !== "function")
      throw new Error("POST missing");
    const r = await handlers.POST({
      request: new Request("http://localhost/api/public/assistant-study", {
        method: "POST",
        body: "{}",
      }),
    } as Parameters<typeof handlers.POST>[0]);
    expect(r instanceof Response && r.status).toBe(401);
  });
  it("binds the code to its first sender and sets five minutes from receipt", async () => {
    const { db, row } = database({});
    const r = await studyBotAction(db, { ...input, action: "receive" }, 0);
    expect(r.kind).toBe("queued");
    expect(row.recipient).toBe("+967785111222");
    expect(row.send_after).toBe("1970-01-01T00:05:00.000Z");
  });
  it("does not reset the deadline when the client repeats the code", async () => {
    const { db, row } = database({
      recipient: "+967785111222",
      inbound_id: "inbound-1",
      send_after: "1970-01-01T00:05:00.000Z",
      status: "queued",
    });
    await studyBotAction(db, { ...input, action: "receive", inboundId: "inbound-2" }, 60000);
    expect(row.send_after).toBe("1970-01-01T00:05:00.000Z");
  });
  it("never discloses a private file to a different phone", async () => {
    const { db, sign } = database({ recipient: "+967785111222" });
    expect(
      (await studyBotAction(db, { ...input, phone: "785333444", action: "receive" })).kind,
    ).toBe("missing");
    expect(sign).not.toHaveBeenCalled();
  });
  it("offers the actual document only after five minutes and never resends ambiguous outcomes", async () => {
    const { db, sign, row } = database({
      recipient: "+967785111222",
      inbound_id: input.inboundId,
      send_after: "1970-01-01T00:05:00.000Z",
      status: "queued",
    });
    expect((await studyBotAction(db, { ...input, action: "ready" }, 299999)).kind).toBe("waiting");
    expect(sign).not.toHaveBeenCalled();
    expect((await studyBotAction(db, { ...input, action: "ready" }, 300000)).kind).toBe("document");
    expect(row.status).toBe("sending");
    expect((await studyBotAction(db, { ...input, action: "ready" }, 400000)).kind).toBe("already");
    expect(sign).toHaveBeenCalledTimes(1);
    await studyBotAction(db, { ...input, action: "accepted", providerId: "wamid-test" }, 400000);
    expect(row.status).toBe("accepted");
  });
});
