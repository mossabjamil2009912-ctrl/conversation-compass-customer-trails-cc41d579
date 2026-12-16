// Legacy callers now perform a read-only source check. No files or records are copied.
import { remoteList } from "./catalog-remote.server";
export type SyncResult = {
  remote: number; imported: string[]; updated: string[]; linked: string[]; skipped: string[]; failed: string[];
};
export async function syncRemoteCatalogs(_max = 2): Promise<SyncResult> {
  const { catalogs } = await remoteList();
  return { remote: catalogs.length, imported: [], updated: [], linked: [], skipped: [], failed: [] };
}
