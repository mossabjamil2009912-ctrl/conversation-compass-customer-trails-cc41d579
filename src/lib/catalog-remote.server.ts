// Read-only access to the approved source. Never copy files or fall back to another library.
import { CATALOG_ORIGIN, parseSourceLibrary } from "./catalog-source";
import { z } from "zod";
import { brandOf, matchesProductBrand, pickCatalog, productRequest } from "./catalog-pick";
export const REMOTE_ORIGIN = CATALOG_ORIGIN;
export type RemoteList = ReturnType<typeof parseSourceLibrary>;
export type RemoteCatalog = RemoteList["catalogs"][number];
export type RemoteFile = { id: string; file_url: string | null; category: string | null };
export async function remoteList(): Promise<RemoteList> {
  const response = await fetch(`${REMOTE_ORIGIN}/api/public/library-export`, {
    signal: AbortSignal.timeout(20_000), redirect: "manual",
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json"))
    throw new Error("تعذر الوصول إلى مصدر الكتالوجات المعتمد. حاول مرة أخرى.");
  return parseSourceLibrary(await response.json());
}
export async function remoteFile(id: string): Promise<RemoteFile | null> {
  const list = await remoteList();
  const entry = list.catalogs.find((c) => c.id === id);
  return entry ? { id: entry.id, file_url: entry.file_url, category: entry.category_id } : null;
}
export const absolute = (u: string) => new URL(u, REMOTE_ORIGIN).href;

const profileSchema = z.object({
  catalog_id: z.string().uuid(), title: z.string(),
  summary: z.object({ ar: z.string().nullish(), en: z.string().nullish() }).nullish(),
  product_type: z.string().nullish(), models: z.array(z.string()).nullish(),
  specs: z.array(z.object({ model: z.string(), key_specs: z.string() })).nullish(),
  specs_status: z.string().nullish(), specs_note: z.string().nullish(),
});
const profilesSchema = z.object({ profiles: z.array(profileSchema) });
const chunksSchema = z.object({ chunks: z.array(z.object({
  page: z.number().int(), content: z.string(),
})) });
export type RemoteProfile = z.infer<typeof profileSchema>;

async function sourceSpecs(params: Record<string, string>) {
  const response = await fetch(`${REMOTE_ORIGIN}/api/public/library-specs-export?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(20_000), redirect: "manual",
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json"))
    throw new Error("تعذر قراءة مواصفات المصدر المعتمد.");
  return response.json() as Promise<unknown>;
}

/** Bounded, read-only retrieval: never persist profiles or download PDF files. */
export async function remoteProductContext(questions: string[]) {
  const latest = questions.at(-1) ?? "";
  const productQuestion = [...questions].reverse().find((q) => brandOf(q)) ?? latest;
  const brand = brandOf(productQuestion);
  const { kw } = productRequest(productQuestion);
  // The source uses literal substring search, not AND search ("Solis 50" misses ranges).
  const q = (brand ? kw == null ? brand : String(kw) : latest).trim().slice(0, 160);
  if (!q) return { profiles: [], pages: [], unavailable: false };
  try {
    let profiles = profilesSchema.parse(await sourceSpecs({ mode: "profiles", q, limit: "12" })).profiles;
    if (brand) profiles = profiles.filter((p) => matchesProductBrand(`${p.title} ${(p.models ?? []).join(" ")}`, brand));
    if (brand && kw != null) {
      const match = pickCatalog(profiles.map((p) => ({ id: p.catalog_id, title: p.title,
        keywords: (p.models ?? []).join(" "), doc_type: "datasheet" })), brand, kw);
      profiles = match.kind === "one" ? profiles.filter((p) => p.catalog_id === match.cat.id) : [];
    }
    profiles = profiles.slice(0, 4);
    const pages: { title: string; page: number; content: string }[] = [];
    for (const profile of profiles.slice(0, 2)) {
      try {
        const result = chunksSchema.parse(await sourceSpecs({ mode: "chunks", catalog_id: profile.catalog_id, limit: "6" }));
        for (const chunk of result.chunks.slice(0, 6)) {
          // Bad extraction is not reliable evidence; the profile remains available.
          if ((chunk.content.match(/[\uFB50-\uFEFF]/g)?.length ?? 0) > 20 || /\/gid\d+/.test(chunk.content)) continue;
          pages.push({ title: profile.title, page: chunk.page, content: chunk.content.slice(0, 2500) });
        }
      } catch { /* Optional page text must not discard available source specifications. */ }
    }
    return { profiles, pages, unavailable: false };
  } catch {
    return { profiles: [], pages: [], unavailable: true };
  }
}
