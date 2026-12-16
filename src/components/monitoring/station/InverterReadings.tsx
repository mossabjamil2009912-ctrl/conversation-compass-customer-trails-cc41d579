import type { Device } from "@/lib/telemetry/solis.server";
import { stationText } from "./station-units";

/** Provider power fields differ: Deye reports PV power; Solis reports AC output. */
export function InverterReadings({
  devices,
  source,
  known,
}: {
  devices: Device[];
  source: string;
  known: boolean;
}) {
  const inverters = devices.filter((d) => d.kind === "inverter");
  return (
    <section className="inverter-readings grid gap-2" aria-label="قراءات كل إنفرتر وبطاريته">
      <h3 className="text-xs font-bold text-muted-foreground">قراءات كل إنفرتر وبطاريته</h3>
      {!known ? (
        <p className="text-xs text-muted-foreground">
          قراءات الأجهزة غير متاحة حالياً؛ لا يؤثر ذلك على القراءات العامة للمنظومة.
        </p>
      ) : !inverters.length ? (
        <p className="text-xs text-muted-foreground">لا توجد بيانات إنفرترات متاحة.</p>
      ) : (
        <div className="grid gap-2">
          {inverters.map((d) => (
            <article
              key={d.sn}
              className="inverter-reading rounded-lg border border-border bg-card p-3"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <b className="block break-words text-xs">إنفرتر {d.model || "—"}</b>
                  <span className="block text-[10px] text-muted-foreground" dir="ltr">
                    {d.sn}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {d.state === 1 ? "متصل" : d.state === 3 ? "تنبيه" : "غير متصل"}
                </span>
              </div>
              <div className="inverter-values mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {source === "Deye Cloud" && (
                  <Reading label="قدرة الألواح الآن" value={stationText(d.powerKw, "kW")} />
                )}
                <Reading label="إنتاج اليوم" value={stationText(d.dayKwh, "kWh")} />
                <Reading label="شحن البطارية" value={stationText(d.battery?.soc, "%")} />
                <Reading label="جهد البطارية" value={stationText(d.battery?.v, "V")} />
                <Reading label="تيار البطارية" value={stationText(d.battery?.a, "A")} />
                <Reading
                  label="قدرة البطارية · موجب شحن / سالب تفريغ"
                  value={stationText(d.battery?.kw, "kW")}
                />
              </div>
              {d.measuredAt && (
                <p className="mt-2 text-[10px] text-muted-foreground">
                  وقت قراءة الجهاز · اليمن:{" "}
                  <span dir="ltr">
                    {new Date(d.measuredAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Aden",
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </span>
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-[10px] text-muted-foreground">{label}</span>
      <b className="block text-sm" dir="ltr">
        {value}
      </b>
    </div>
  );
}
