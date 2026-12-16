import { afterEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/bot-step";
import { mergeFormulas } from "@/lib/formulas";
vi.mock("@/lib/customer-quote.server", () => ({
  loadCustomerQuoteContext: vi.fn(async () => ({
    items: [],
    formulas: mergeFormulas(null),
    price: 290,
    hidden: [],
  })),
}));
afterEach(() => vi.unstubAllEnvs());
const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function") throw new Error("Missing API handlers");
const post = handlers.POST;
if (!post || typeof post !== "function") throw new Error("Missing POST handler");
const call = async (body: string, secret?: string) => {
  const response = await post({
    request: new Request("http://localhost/api/public/bot-step", {
      method: "POST",
      body,
      headers: secret ? { "x-bot-secret": secret } : {},
    }),
  } as Parameters<typeof post>[0]);
  if (!(response instanceof Response)) throw new Error("Expected an HTTP response");
  return response;
};
describe("protected customer bot API", () => {
  it("refuses unauthenticated callers before reading data", async () => {
    vi.stubEnv("BOT_INGEST_SECRET", "test-bot-key");
    expect((await call("{}")).status).toBe(401);
  });
  it("validates authenticated input", async () => {
    vi.stubEnv("BOT_INGEST_SECRET", "test-bot-key");
    expect((await call('{"state":{"answers":"bad"}}', "test-bot-key")).status).toBe(400);
  });
  it("returns the same system menu and does not cache answers", async () => {
    vi.stubEnv("BOT_INGEST_SECRET", "test-bot-key");
    const r = await call("{}", "test-bot-key");
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const d = await r.json();
    expect(d.step.options.map((o: { id: string }) => o.id)).toEqual([
      "res",
      "com",
      "ind",
      "agr",
      "med",
    ]);
    expect(d.wa_payload).toBeTruthy();
  });
  it("rejects oversized requests", async () => {
    vi.stubEnv("BOT_INGEST_SECRET", "test-bot-key");
    expect((await call("x".repeat(32769), "test-bot-key")).status).toBe(413);
  });
});
