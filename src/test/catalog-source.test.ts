import { describe, expect, it, vi, afterEach } from "vitest";
import { CATALOG_ORIGIN, parseSourceLibrary } from "@/lib/catalog-source";
import { remoteList, remoteFile } from "@/lib/catalog-remote.server";
const id = "20185a76-07b9-4cb9-aef0-4cd1bc8c0f04";
const docId = "2ed849ab-f532-55ce-b536-fc5887f956b8";
const item = { id, title: "Approved manual", created_at: "2026-12-16", file_url: `${CATALOG_ORIGIN}/manual.pdf` };
const source = { categories: [], catalogs: [item], documents: [{
  id: docId, title: "Approved certificate", type: "certificate", file_url: `${CATALOG_ORIGIN}/certificate.pdf`,
}] };
afterEach(() => vi.unstubAllGlobals());
describe("approved catalog source", () => {
  it("includes both catalogs and additional product files", () => {
    expect(parseSourceLibrary(source).catalogs.map((c) => c.id)).toEqual([id, docId]);
  });
  it("keeps documents whose page count is unknown", () => {
    expect(parseSourceLibrary({ ...source, documents: [{ ...source.documents[0], page_count: null }] }).catalogs[1]?.id).toBe(docId);
  });
  it("rejects files from an unrelated source", () => {
    expect(() => parseSourceLibrary({ ...source, catalogs: [{ ...item, file_url: "https://other.example/manual.pdf" }] })).toThrow();
  });
  it("permits source-listed YouTube product videos", () => {
    expect(parseSourceLibrary({ ...source, documents: [{ ...source.documents[0], file_url: "https://www.youtube.com/watch?v=abc", type: "video" }] }).catalogs[1]?.media_type).toBe("youtube");
  });
  it("uses direct source links without copying files", async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json(source));
    vi.stubGlobal("fetch", fetcher);
    expect((await remoteFile(docId))?.file_url).toBe(`${CATALOG_ORIGIN}/certificate.pdf`);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe(`${CATALOG_ORIGIN}/api/public/library-export`);
  });
  it("does not fall back to the old library when the source fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    await expect(remoteList()).rejects.toThrow("مصدر الكتالوجات المعتمد");
  });
  it("does not return an old catalog absent from the approved source", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(source)));
    expect(await remoteFile("1a1e7af8-1d20-4168-a95f-facd36f5380b")).toBeNull();
  });
});
