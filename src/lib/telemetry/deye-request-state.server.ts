import { DEYE_BACKOFF_MS, deyeRequestAllowed } from "./deye-request-policy";

export async function assertDeyeAvailable(account: string) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { data, error } = await db.from("telemetry_request_state")
    .select("next_allowed_at").eq("key", `deye:${account}`).maybeSingle();
  if (error) throw new Error("تعذر التحقق من مهلة طلبات Deye");
  if (!deyeRequestAllowed(data?.next_allowed_at ?? null, Date.now()))
    throw new Error("Deye: مهلة تهدئة الطلبات فعالة");
}

export async function pauseDeye(account: string) {
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const { error } = await db.from("telemetry_request_state").upsert({
    key: `deye:${account}`,
    next_allowed_at: new Date(Date.now() + DEYE_BACKOFF_MS).toISOString(),
  });
  if (error) throw new Error("تعذر حفظ مهلة طلبات Deye");
}