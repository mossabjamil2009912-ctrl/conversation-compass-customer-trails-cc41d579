// Catalog platform (moved here from the separate catalog app): public browsing + staff management.
// Tables catalog_* are server-only; files live in the private "catalogs" storage bucket.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";



function check(pw: string) {
  const real = process.env["DASHBOARD_PASSWORD"];
  if (!real || pw !== real) throw new Error("كلمة المرور غير صحيحة");
}

export type CatalogItem = {
  id: string;
  title: string;
  description: string;
  keywords: string;
  category_id: string | null;
  language: string;
  page_count: number;
  created_at: string;
  cover_url: string | null;
  doc_type?: string;
  media_type?: string;
};

export const listCatalogs = createServerFn({ method: "GET" }).handler(async () => {
  const { remoteList } = await import("./catalog-remote.server");
  return remoteList();
});

export const getCatalog = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { remoteList } = await import("./catalog-remote.server");
    const { catalogs } = await remoteList();
    const entry = catalogs.find((c) => c.id === data.id);
    return entry ? {
      id: entry.id, title: entry.title, file_url: entry.file_url,
      download_url: entry.media_type === "youtube" ? null : entry.file_url,
      media_type: entry.media_type,
    } : null;
  });

/** Only public product names and specifications, never prices or private records. */
export const findProductSpecifications = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().max(500), previous: z.string().max(500).optional() }).parse(d))
  .handler(async ({ data }): Promise<{ content: string } | null> => {
    // Product questions continue to the assistant, which reads only the approved source.
    return null;
  });

/** Assistant: "كتالوج سوليس 50" -> exactly one matching catalog (or a short reason). */
export const findCatalogFile = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ text: z.string().max(500), previous: z.string().max(500).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { parseCatalogRequest, pickCatalog, documentType } = await import("@/lib/catalog-pick");
    const text = parseCatalogRequest(data.text)
      ? data.text
      : /^\s*[\d٠-٩۰-۹.]+\s*(?:كيلو|kw|kwh|وات|w)?\s*$/i.test(data.text) && data.previous
        ? `${data.previous.replace(/[\d٠-٩۰-۹]+(?:\.[\d٠-٩۰-۹]+)?/g, "")} ${data.text}`
        : data.text;
    const req = parseCatalogRequest(text);
    if (!req) return null;
    const { remoteList } = await import("./catalog-remote.server");
    const { catalogs } = await remoteList();
    const r = pickCatalog(catalogs, req.brand, req.kw, documentType(text));
    if (r.kind !== "one") return { kind: r.kind, kw: req.kw, options: r.options } as const;
    return {
      kind: "one", kw: req.kw, options: [], id: r.cat.id, title: r.cat.title,
      url: catalogs.find((c) => c.id === r.cat.id)?.file_url ?? null,
      media_type: catalogs.find((c) => c.id === r.cat.id)?.media_type ?? "pdf",
    } as const;
  });

/* ---------- Staff management (CRM dashboard password) ---------- */

export const catalogUploadUrls = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string() }).parse(d))
  .handler(async ({ data }): Promise<{ id: string; filePath: string; coverPath: string; fileToken: string; coverToken: string }> => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

export const saveCatalog = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        pw: z.string(),
        id: z.string().uuid(),
        title: z.string().min(1).max(300),
        description: z.string().max(3000),
        keywords: z.string().max(3000),
        category_id: z.string().uuid().nullable(),
        language: z.enum(["ar", "en"]),
        file_path: z.string(),
        cover_path: z.string().nullable(),
        page_count: z.number().int().min(0),
        pages: z.array(z.object({ page: z.number().int(), content: z.string() })).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

/** Builds the short spec sheet the assistant reads for one catalog (one AI call). */
export const replaceCatalogDocument = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        pw: z.string(),
        id: z.string().uuid(),
        file_path: z.string().regex(/^files\/[a-f0-9-]+-\d{8}\.pdf$/),
        cover_path: z.string().regex(/^covers\/[a-f0-9-]+-\d{8}\.jpg$/),
        language: z.enum(["ar", "en"]),
        page_count: z.number().int().min(1).max(2000),
        pages: z
          .array(z.object({ page: z.number().int().min(1), content: z.string().max(100000) }))
          .min(1)
          .max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

/** Builds the short spec sheet the assistant reads for one catalog (one AI call). */
export const buildCatalogProfile = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

export const deleteCatalog = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

export const addCatalogCategory = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), name: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

export const deleteCatalogCategory = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    throw new Error("إدارة الملفات تتم في مشروع الكتالوجات الأصلي فقط.");
  });

/** Staff: pull new or changed catalogs from the catalog site now. */
export const syncCatalogSite = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string() }).parse(d))
  .handler(async ({ data }) => {
    check(data.pw);
    const { syncRemoteCatalogs } = await import("@/lib/catalog-sync.server");
    return syncRemoteCatalogs(3);
  });
