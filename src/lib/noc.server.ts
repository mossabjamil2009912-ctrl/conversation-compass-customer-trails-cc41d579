import type { NocStation } from "./noc";
/** The owner chose an open NOC: no password is required to view or classify stations. */
export function verifyNoc(_pw?: string) {}
export async function loadNoc() {
  const { supabaseAdmin: db } = await import("./db.server");
  const { data: systems, error } = await db
    .from("monitored_systems")
    .select("id,customer_name,station_id,brand,last_seen_at")
    .eq("active", true)
    .order("id")
    .limit(501);
  if (error) throw new Error("تعذر قراءة المحطات");
  if ((systems?.length ?? 0) > 500)
    throw new Error("تجاوزت المحطات حد العرض؛ يلزم توسيع طريقة التحميل");
  const list = systems ?? [],
    ids = list.map((s) => s.id);
  const [metadata, alerts] = await Promise.all([
    ids.length
      ? db.from("station_noc_metadata").select("*").in("system_id", ids).limit(500)
      : { data: [], error: null },
    ids.length
      ? db
          .from("system_alerts")
          .select("id,system_id,kind,detail,opened_at")
          .in("system_id", ids)
          .is("resolved_at", null)
          .order("opened_at", { ascending: false })
          .limit(1000)
      : { data: [], error: null },
  ]);
  if (metadata.error || alerts.error) throw new Error("تعذر قراءة تصنيف المحطات أو التنبيهات");
  const stations: NocStation[] = [];
  for (let i = 0; i < list.length; i += 4) {
    stations.push(
      ...(await Promise.all(
        list.slice(i, i + 4).map(async (s) => {
          const { data: reading, error: readError } = await db
            .from("system_readings")
            .select("ts,pv_kw,load_kw,grid_kw,soc,battery_v,battery_kw,day_pv_kwh")
            .eq("system_id", s.id)
            .order("ts", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (readError) throw new Error("تعذر قراءة قياسات المحطات");
          const m = metadata.data?.find((m) => m.system_id === s.id);
          return {
            id: s.id,
            name: s.customer_name || s.station_id,
            brand: s.brand,
            seen: s.last_seen_at,
            city: m?.city || "",
            vital: m?.vital ?? false,
            hidden: m?.hidden ?? false,
            reading,
            alerts: (alerts.data ?? [])
              .filter((a) => a.system_id === s.id)
              .map(({ id, kind, detail, opened_at }) => ({ id, kind, detail, opened_at })),
          };
        }),
      )),
    );
  }
  return { stations, fetchedAt: new Date().toISOString() };
}
