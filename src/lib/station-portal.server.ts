import { createHash } from "node:crypto";
import { setResponseHeader } from "@tanstack/react-start/server";
import { portalLinkValid } from "./station-portal-access";

export const portalHash = (token: string) => createHash("sha256").update(token).digest("hex");
export async function authorizedPortal(token: string) {
  setResponseHeader("Cache-Control", "no-store");
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new Error("الرابط غير صالح أو انتهت صلاحيته؛ اطلب رابطاً جديداً من أكتس");
  const { supabaseAdmin: db } = await import("./db.server");
  const { data: link, error } = await db
    .from("station_portal_links")
    .select("system_id,customer_phone,expires_at,revoked_at")
    .eq("token_hash", portalHash(token))
    .maybeSingle();
  if (error) throw new Error("تعذر التحقق من الرابط الآن");
  if (!link) throw new Error("الرابط غير صالح أو انتهت صلاحيته؛ اطلب رابطاً جديداً من أكتس");
  const { data: system, error: se } = await db
    .from("monitored_systems")
    .select(
      "id,brand,station_id,customer_name,customer_phone,active,expected_daily_kwh,tariff_per_kwh",
    )
    .eq("id", link.system_id)
    .maybeSingle();
  if (se) throw new Error("تعذر تحميل المحطة الآن");
  if (!system || !portalLinkValid(link, system))
    throw new Error("الرابط غير صالح أو انتهت صلاحيته؛ اطلب رابطاً جديداً من أكتس");
  return { db, system };
}
