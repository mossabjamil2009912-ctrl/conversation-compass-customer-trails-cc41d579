import type { SupabaseClient } from "@supabase/supabase-js";
import { nocPresentationPatchSchema, type NocPresentationPatch } from "./noc-presentation";
// Temporary schema-neutral view of the generated client until Cloud type regeneration is available.
async function client(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("./db.server");
  return supabaseAdmin;
}
export async function readNocPresentation() {
  const db = await client();
  const { data, error } = await db
    .from("noc_presentations")
    .select("settings")
    .eq("id", "wallboard")
    .single();
  if (error) throw new Error("تعذر تحميل إعدادات العرض المشتركة");
  return nocPresentationPatchSchema.parse(data?.settings ?? {});
}
export async function writeNocPresentation(patch: NocPresentationPatch) {
  const db = await client();
  const { error } = await db.rpc("patch_noc_presentation", { patch });
  if (error) throw new Error("تعذر حفظ إعدادات العرض المشتركة");
  return { ok: true };
}
