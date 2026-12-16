import { deyeOverview } from "./deye-display";
/** Invoked only after existing station authorization. Public viewers never trigger provider login. */
export async function huaweiStoredView(id: string, part: "overview" | "chart" | "devices" | "alarms") {
  if (part !== "overview") return { ok: false as const, error: "هذه التفاصيل غير متاحة في تجربة هواوي الحالية؛ استخدم FusionSolar" };
  const { supabaseAdmin: db } = await import("@/lib/db.server");
  const [{data:station,error}, {data:latest,error:readingError}] = await Promise.all([
    db.from("monitored_systems").select("customer_name").eq("id",id).single(),
    db.from("system_readings").select("ts,pv_kw,load_kw,grid_kw,soc,battery_v,day_pv_kwh").eq("system_id",id).order("ts",{ascending:false}).limit(1).maybeSingle(),
  ]);
  if (error || readingError) throw new Error("تعذر تحميل بيانات هواوي المحفوظة");
  const reading = latest ? { ts:latest.ts,pvKw:latest.pv_kw,loadKw:latest.load_kw,gridKw:latest.grid_kw,soc:latest.soc,batteryV:latest.battery_v,dayPvKwh:latest.day_pv_kwh,faults:[] } : null;
  return {ok:true as const,overview:deyeOverview(reading,{name:station?.customer_name ?? "",capacityKwp:null})};
}
