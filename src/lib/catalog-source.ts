import { z } from "zod";
import { documentType } from "./catalog-pick";

export const CATALOG_ORIGIN = "https://catalog-project-compass.lovable.app";
const sourceUrl = z.string().url().refine((url) => new URL(url).origin === CATALOG_ORIGIN,
  "ملف خارج المصدر المعتمد");
const catalog = z.object({
  id: z.string().uuid(), title: z.string(), description: z.string().default(""),
  keywords: z.string().default(""), category_id: z.string().nullable().default(null),
  language: z.string().default("en"), page_count: z.number().nullish().transform((n) => n ?? 0),
  created_at: z.string(), cover_url: sourceUrl.nullable().default(null), file_url: sourceUrl,
});
const documentUrl = z.string().url().refine((url) => {
  const parsed = new URL(url);
  return parsed.origin === CATALOG_ORIGIN || (parsed.protocol === "https:" &&
    ["www.youtube.com", "youtube.com", "youtu.be"].includes(parsed.hostname));
}, "رابط غير مسموح في ملفات المصدر");
const document = z.object({
  id: z.string().uuid(), title: z.string(), brand: z.string().default(""),
  type: z.string().default("datasheet"), product: z.string().default(""),
  supported_models: z.array(z.string()).default([]), language: z.string().default("en"),
  page_count: z.number().nullish().transform((n) => n ?? 0), catalog_id: z.string().nullable().default(null),
  file_url: documentUrl, cover_url: sourceUrl.nullable().default(null),
});
export function parseSourceLibrary(value: unknown) {
  const source = z.object({
    categories: z.array(z.object({ id: z.string(), name: z.string() })),
    catalogs: z.array(catalog), documents: z.array(document).default([]),
  }).parse(value);
  const byId = new Map(source.catalogs.map((c) => [c.id, c]));
  const entries = source.catalogs.map((c) => ({ ...c, doc_type: documentType(c.title), media_type: "pdf" }));
  const ids = new Set(entries.map((c) => c.id));
  for (const d of source.documents) {
    if (ids.has(d.id)) continue;
    ids.add(d.id);
    const parent = d.catalog_id ? byId.get(d.catalog_id) : undefined;
    entries.push({
      id: d.id, title: d.title, description: d.product,
      keywords: [d.brand, d.product, ...d.supported_models].join(" "),
      category_id: parent?.category_id ?? null, language: d.language,
      page_count: d.page_count, created_at: parent?.created_at ?? "",
      cover_url: d.cover_url, file_url: d.file_url, doc_type: d.type,
      media_type: /youtube\.com|youtu\.be/.test(d.file_url) ? "youtube" : d.type === "video" ? "video" : "pdf",
    });
  }
  return { categories: source.categories, catalogs: entries };
}
