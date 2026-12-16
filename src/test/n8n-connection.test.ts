import { afterEach, describe, expect, it, vi } from "vitest";
import { n8nFetch } from "../lib/n8n.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("linked n8n connection", () => {
  it("sends server requests through the linked connector and preserves webhook authentication", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-project-key");
    vi.stubEnv("N8N_API_KEY", "test-connection-key");
    const mock = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", mock);
    await n8nFetch("/webhook/actes-send", {
      method: "POST",
      headers: { "x-bot-secret": "test-bot-secret" },
      body: "{}",
    });
    expect(mock).toHaveBeenCalledOnce();
    const [url, options] = mock.mock.calls[0] ?? [];
    expect(url).toBe("https://connector-gateway.lovable.dev/n8n/webhook/actes-send");
    expect(options.headers.get("X-Connection-Api-Key")).toBe("test-connection-key");
    expect(options.headers.get("x-bot-secret")).toBe("test-bot-secret");
  });
  it("refuses requests when the connection is missing", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "");
    vi.stubEnv("N8N_API_KEY", "");
    const mock = vi.fn();
    vi.stubGlobal("fetch", mock);
    await expect(n8nFetch("/webhook/actes-send")).rejects.toThrow("لم يكتمل اتصال n8n");
    expect(mock).not.toHaveBeenCalled();
  });
});
