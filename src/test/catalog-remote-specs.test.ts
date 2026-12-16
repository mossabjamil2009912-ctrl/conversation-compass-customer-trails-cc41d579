import { afterEach, describe, expect, it, vi } from "vitest";
import { remoteProductContext } from "../lib/catalog-remote.server";

const id = "018aaeb8-6416-43eb-8e79-29685b5c487c";
const profile = { catalog_id: id, title: "سوليس 30-50K", summary: { ar: "محول هجين", en: "Hybrid inverter" },
  models: ["S6-EH3P50K-H"], specs: [{ model: "S6-EH3P50K-H", key_specs: "50 kW; MPPT 200–850 V" }],
  specs_status: "indexed_revision_unverified", specs_note: "Verify revision" };
const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
afterEach(() => vi.unstubAllGlobals());
describe("approved source specifications", () => {
  it("reads the requested model and pages directly without fetching files or unrelated brands", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ profiles: [profile, { ...profile, title: "Deye 30-50K", models: ["Deye50K"] }] }))
      .mockResolvedValueOnce(json({ chunks: [{ page: 2, content: "MPPT 200–850 V" }] }));
    vi.stubGlobal("fetch", fetcher);
    const result = await remoteProductContext(["كم نطاق MPPT سوليس ٥٠؟"]);
    expect(result.profiles).toEqual([profile]);
    expect(result.pages[0]?.content).toBe("MPPT 200–850 V");
    expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringContaining("mode=profiles&q=50&limit=12"), expect.stringContaining(`mode=chunks&catalog_id=${id}&limit=6`),
    ]);
  });
  it("keeps the earlier product for follow-up questions", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ profiles: [profile] })).mockResolvedValueOnce(json({ chunks: [] }));
    vi.stubGlobal("fetch", fetcher);
    const result = await remoteProductContext(["سوليس 50", "وكم الكفاءة؟"]);
    expect(result.profiles[0]?.catalog_id).toBe(id);
    expect(fetcher.mock.calls[0]?.[0]).toContain("q=50");
  });
  it("preserves verification status and drops corrupt OCR", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json({ profiles: [profile] }))
      .mockResolvedValueOnce(json({ chunks: [{ page: 1, content: "/gid00019 9999 V" }] })));
    const result = await remoteProductContext(["سوليس 50"]);
    expect(result.profiles[0]?.specs_status).toBe("indexed_revision_unverified");
    expect(result.pages).toEqual([]);
  });
  it("does not substitute legacy data when the source fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    expect(await remoteProductContext(["سوليس 50"])).toEqual({ profiles: [], pages: [], unavailable: true });
  });
});