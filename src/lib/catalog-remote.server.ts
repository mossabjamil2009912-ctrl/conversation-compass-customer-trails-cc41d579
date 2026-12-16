// Read-only access to the approved source. Never copy files or fall back to another library.
import { CATALOG_ORIGIN, parseSourceLibrary } from "./catalog-source";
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
