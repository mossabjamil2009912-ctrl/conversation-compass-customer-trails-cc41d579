import { PowerFlow } from "./station/PowerFlow";
import type { nocSummary } from "@/lib/noc";

type Row = ReturnType<typeof nocSummary>["rows"][number];

export function NocStationFlow({ station: s }: { station: Row }) {
  const r = s.fresh ? s.reading : null;
  return (
    <section className="noc-flow-expanded station-screen station-view" aria-label={`تدفق الطاقة في ${s.name}`}>
      <PowerFlow
        source="المحطة"
        pvKw={s.pv}
        loadKw={s.load}
        gridKw={r?.grid_kw ?? null}
        batteryKw={r?.battery_kw ?? null}
        genKw={null}
        soc={r?.soc ?? null}
        updatedAt={r?.ts ?? null}
      />
      {!s.fresh && <p>القياسات قديمة أو غير متاحة · حركة التدفق متوقفة</p>}
    </section>
  );
}