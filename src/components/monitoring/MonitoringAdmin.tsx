import { isCriticalAlert, stationState } from "@/lib/telemetry/alerts";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adminSyncDeye,
  adminSyncSolis,
  adminRemoveSystem,
  adminSaveSystem,
  adminSystems,
  adminTestSystem,
  publicSystems,
} from "@/lib/monitoring.functions";
import { BRANDS, stationBrand, brandLabel, type Brand } from "@/lib/telemetry/types";
import { useBackLayer } from "@/lib/use-back-layer";
import { StationNameEditor } from "./StationNameEditor";
import { StationCustomerLink } from "./StationCustomerLink";
import { StationView } from "./station/StationView";
import { StationDisplay } from "./station/StationDisplay";
import { StationPortalShare } from "./StationPortalShare";

import { stationText } from "./station/station-units";
import actesDefault from "@/assets/actes-station-default.png.asset.json";
import lipowerLogo from "@/assets/lipower-monitoring-logo.png.asset.json";
import sungrowLogo from "@/assets/sungrow-monitoring-logo.svg.asset.json";
import sinexcelLogo from "@/assets/sinexcel-monitoring-logo.png.asset.json";
import pylontechLogo from "@/assets/pylontech-monitoring-logo.png.asset.json";

const agencyFilterLogos = {
  lipower: lipowerLogo.url,
  sungrow: sungrowLogo.url,
  sinexcel: sinexcelLogo.url,
  pylontech: pylontechLogo.url,
};

/** Use the owner's uploaded ACTES wordmark for every station. */
const StationMark = ({ name, brand, size }: { name: string; brand: Brand; size: "sm" | "lg" }) => (
  <img
    src={actesDefault.url}
    alt={`شعار ${name}`}
    width={size === "sm" ? 56 : 64}
    height={size === "sm" ? 56 : 64}
    className={`station-${brand} station-mark-glow ${size === "sm" ? "h-14 w-14 rounded-full" : "h-16 w-16 rounded-lg"} shrink-0 border-2 object-contain`}
  />
);

type Filter = "all" | "ok" | "alert" | "offline";
// Display filters are independent of the providers that currently support live polling.
const MONITORING_BRANDS = [
  { id: "solis", label: "Solis" },
  { id: "deye", label: "Deye" },
  { id: "huawei", label: "Huawei" },
  { id: "lipower", label: "LiPower" },
  { id: "sungrow", label: "Sungrow" },
  { id: "sinexcel", label: "Sinexcel" },
  { id: "pylontech", label: "Pylontech" },
] as const;
type MonitoringBrand = (typeof MONITORING_BRANDS)[number]["id"];

/** Staff: link customers' inverters and see every system's state. */
export function MonitoringAdmin({ pw, readOnly = false }: { pw: string; readOnly?: boolean }) {
  const qc = useQueryClient();
  const list = useServerFn(adminSystems),
    test = useServerFn(adminTestSystem),
    save = useServerFn(adminSaveSystem),
    remove = useServerFn(adminRemoveSystem),
    sync = useServerFn(adminSyncSolis),
    syncDeye = useServerFn(adminSyncDeye);
  const [syncMsg, setSyncMsg] = useState("");
  const publicList = useServerFn(publicSystems);
  const q = useQuery({
    queryKey: [readOnly ? "public-systems" : "admin-systems"],
    queryFn: () => (readOnly ? publicList() : list({ data: { pw } })),
    refetchInterval: 60_000,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const [adding, setAdding] = useState(false),
    [open, setOpen] = useState<string | null>(null),
    [filter, setFilter] = useState<Filter>("all"),
    [brandF, setBrandF] = useState<MonitoringBrand | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    brand: "deye" as Brand,
    stationId: "",
    serial: "",
    expected: "",
    tariff: "",
  });
  const [msg, setMsg] = useState(""),
    [search, setSearch] = useState("");
  const closeStation = () => {
    setOpen(null);
    void qc.invalidateQueries({ queryKey: [readOnly ? "public-systems" : "admin-systems"] });
  };
  useBackLayer(adding || open !== null, () => {
    setAdding(false);
    if (open !== null) closeStation();
  });
  const link = { pw, brand: form.brand, stationId: form.stationId, serial: form.serial };
  const tryIt = useMutation({
    mutationFn: () => test({ data: link }),
    onSuccess: (r) =>
      setMsg(
        r.ok
          ? `تم الاتصال ✓ — الإنتاج الآن ${stationText(r.reading.pvKw, "kW")}، البطارية ${r.reading.soc ?? "—"}٪`
          : `فشل الاتصال: ${r.error}`,
      ),
  });
  const keep = useMutation({
    mutationFn: () =>
      save({
        data: {
          ...link,
          phone: form.phone,
          name: form.name,
          expectedDailyKwh: form.expected ? Number(form.expected) : null,
          tariff: Number(form.tariff) || 0,
        },
      }),
    onSuccess: () => {
      setAdding(false);
      setMsg("");
      void qc.invalidateQueries({ queryKey: ["admin-systems"] });
    },
    onError: (e) => setMsg(e instanceof Error ? e.message : "تعذر الحفظ"),
  });
  const del = useMutation({
    mutationFn: (id: string) => remove({ data: { pw, id } }),
    onSuccess: () => {
      setOpen(null);
      void qc.invalidateQueries({ queryKey: ["admin-systems"] });
    },
  });
  // Auto-sync SolisCloud and Deye Cloud stations every 3 minutes while this screen is open (owner removed the manual button).
  useQuery({
    queryKey: ["solis-autosync"],
    enabled: !readOnly,
    queryFn: async () => {
      const [r, rd] = await Promise.all([sync({ data: { pw } }), syncDeye({ data: { pw } })]);
      setSyncMsg(r.ok ? "" : r.error);
      if ((r.ok && r.added) || (rd.ok && rd.added))
        void qc.invalidateQueries({ queryKey: ["admin-systems"] });
      return r.ok;
    },
    refetchInterval: 180_000,
    staleTime: 170_000,
  });
  const d = q.data;
  const stateOf = (id: string, seen: string | null): Filter => {
    const reading = d?.latest.find((r) => r.system_id === id);
    return stationState(
      reading,
      seen,
      Boolean(d?.alerts.some((a) => a.system_id === id && isCriticalAlert(a.kind))),
    );
  };
  const warnOf = (id: string) =>
    (d?.alerts ?? []).some((a) => a.system_id === id && !isCriticalAlert(a.kind));
  const label: Record<Filter, string> = {
    all: "الكل",
    ok: "تعمل",
    alert: "تنبيه",
    offline: "غير متصلة",
  };
  const rows = (d?.systems ?? [])
    .filter(
      (s) =>
        (filter === "all"
          ? stateOf(s.id, s.last_seen_at) === "ok"
          : stateOf(s.id, s.last_seen_at) === filter) &&
        (brandF === null || s.brand === brandF) &&
        (!search ||
          `${s.customer_name} ${s.customer_phone} ${s.station_id}`.includes(search.trim())),
    )
    .sort((a, b) =>
      (a.customer_name || a.customer_phone || a.station_id)
        .trim()
        .localeCompare((b.customer_name || b.customer_phone || b.station_id).trim(), "ar", {
          numeric: true,
          sensitivity: "base",
        }),
    );
  const bs = (d?.systems ?? []).filter((s) => brandF === null || s.brand === brandF);
  const value = stationText;
  const sel = d?.systems.find((s) => s.id === open);
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value });
  return (
    <div dir="rtl" className="station-screen station-monitoring-list mx-auto grid w-full max-w-2xl gap-3 p-3 lg:max-w-none">
      <div className="station-monitoring-toolbar grid gap-3">
      <div role="group" aria-label="الماركة" className="station-monitoring-brands">
        <Button
          variant="outline"
          type="button"
          aria-label="All"
          aria-pressed={brandF === null}
          onClick={() => {
            setBrandF(null);
            setFilter("all");
          }}
          className={`h-9 min-w-0 gap-1.5 rounded-xl border-2 px-2 text-sm font-bold ${brandF === null ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
        >
          <span dir="ltr">All</span>
          <span className="text-xs">{d?.systems.length ?? 0}</span>
        </Button>
        {MONITORING_BRANDS.map(({ id: b, label: brandName }) => {
          const n = (d?.systems ?? []).filter((s) => s.brand === b).length;
          return (
            <Button
              variant="outline"
              key={b}
              type="button"
              aria-label={brandName}
              aria-pressed={brandF === b}
              onClick={() => {
                setBrandF(b);
                setFilter("all");
              }}
              className={`station-${b} station-brand-filter h-9 min-w-0 gap-1.5 rounded-xl border-2 px-2 text-sm font-bold`}
            >
              {b in agencyFilterLogos ? (
                <img
                  src={agencyFilterLogos[b as keyof typeof agencyFilterLogos]}
                  alt={brandName}
                  width={150}
                  height={36}
                  className="station-agency-filter-logo"
                />
              ) : <span dir="ltr">{brandName}</span>}
              <span className="station-brand-count rounded-full px-1.5 text-xs">{n}</span>
            </Button>
          );
        })}
      </div>
      <Input
        aria-label="بحث"
        placeholder={readOnly ? "بحث باسم المحطة" : "بحث باسم المحطة أو الجوال"}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      </div>
      {d && (
        <div className="station-monitoring-stats" role="group" aria-label="حالة المحطات">
          {(
            [
              ["المحطات", bs.length, "all"],
              ["تعمل", bs.filter((s) => stateOf(s.id, s.last_seen_at) === "ok").length, "ok"],
              [
                "تنبيه",
                bs.filter((s) => stateOf(s.id, s.last_seen_at) === "alert").length,
                "alert",
              ],
              [
                "متوقفة",
                bs.filter((s) => stateOf(s.id, s.last_seen_at) === "offline").length,
                "offline",
              ],
            ] as const
          ).map(([l, n, k]) => (
            <Button
              key={k}
              variant="outline"
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-xl ${k === "ok" ? "station-working border-s-green/30" : filter === k ? "border-primary" : "border-border"}`}
            >
              <span
                className={`text-[10px] font-normal ${k === "ok" ? "" : "text-muted-foreground"}`}
              >
                {l}
              </span>
              <b className="text-xs">{n}</b>
            </Button>
          ))}
        </div>
      )}
      {syncMsg && (
        <p role="status" className="text-sm">
          {syncMsg}
        </p>
      )}
      {q.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          جارٍ التحميل...
        </p>
      ) : q.isError ? (
        <p role="alert" className="text-sm text-destructive">
          تعذر التحميل
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">لا توجد منظومات مربوطة بعد</p>
      ) : (
        <div className="station-monitoring-cards grid gap-3" role="group" aria-label="بطاقات المحطات">
        {rows.map((s) => {
          const st = stateOf(s.id, s.last_seen_at),
            r = d?.latest.find((x) => x.system_id === s.id),
            alerts = (d?.alerts ?? []).filter(
              (x) => x.system_id === s.id && isCriticalAlert(x.kind),
            );
          return (
            <div
              key={s.id}
              className={`station-${s.brand} station-list-card relative isolate overflow-hidden rounded-lg border border-border bg-card`}
            >
              {
                <img
                  src={actesDefault.url}
                  alt=""
                  aria-hidden="true"
                  width={585}
                  height={341}
                  className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-contain opacity-[0.07]"
                />
              }
              <Button
                variant="ghost"
                onClick={() => setOpen(s.id)}
                className="station-monitoring-card-button !grid h-auto w-full grid-cols-1 justify-items-stretch gap-3 whitespace-normal rounded-none p-3 text-start"
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <StationMark
                      name={s.customer_name || s.station_id}
                      brand={stationBrand(s.brand)}
                      size="sm"
                    />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-bold">
                        {s.customer_name || s.customer_phone}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        <span className="station-brand-label font-bold">
                          {brandLabel(s.brand)}
                        </span>{" "}
                        · {s.station_id}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-2 py-1 text-[11px] ${st === "alert" ? "text-destructive bg-destructive/10" : st === "ok" ? "station-working" : "text-muted-foreground bg-muted"}`}
                  >
                    {st === "ok" && warnOf(s.id) ? (
                      <>
                        تعمل <span className="text-orange-700">· تنبيه</span>
                      </>
                    ) : (
                      label[st]
                    )}
                  </span>
                </span>
                <span className="grid w-full grid-cols-3 gap-2 border-t border-border pt-3">
                  {[
                    ["إنتاج اليوم", value(r?.day_pv_kwh, "kWh")],
                    ["التوليد اللحظي", value(r?.pv_kw, "kW")],
                    ["شحن البطارية", value(r?.soc, "%")],
                  ].map(([l, v]) => (
                    <span key={l} className="min-w-0">
                      <span className="block text-[11px] font-normal text-muted-foreground">
                        {l}
                      </span>
                      <b className="block text-right text-sm">
                        <bdi dir="ltr">{v}</bdi>
                      </b>
                    </span>
                  ))}
                </span>
              </Button>
              {filter === "alert" && alerts.length > 0 && (
                <div className="border-t border-border px-3 py-2 text-xs text-destructive">
                  {alerts.map((a) => (
                    <p key={a.id} className="break-words">
                      {a.detail || a.kind}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
      {adding && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setAdding(false)}
        >
          <div
            className="grid w-full max-w-sm gap-2 rounded-2xl bg-background p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-bold">ربط منظومة عميل</h2>
            <Input
              aria-label="اسم العميل"
              placeholder="اسم العميل"
              value={form.name}
              onChange={set("name")}
            />
            <Input
              aria-label="جوال العميل"
              placeholder="جوال العميل (77xxxxxxx)"
              inputMode="tel"
              value={form.phone}
              onChange={set("phone")}
            />
            <select
              aria-label="ماركة الإنفرتر"
              value={form.brand}
              onChange={set("brand")}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              {BRANDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
            <Input
              aria-label="رقم المحطة"
              placeholder={
                `رقم المحطة في ${brandLabel(form.brand)}`
              }
              value={form.stationId}
              onChange={set("stationId")}
            />
            {form.brand === "solis" && (
              <Input
                aria-label="الرقم التسلسلي للإنفرتر"
                placeholder="الرقم التسلسلي للإنفرتر (SN)"
                value={form.serial}
                onChange={set("serial")}
              />
            )}
            <Input
              aria-label="الإنتاج المتوقع يومياً"
              placeholder="الإنتاج المتوقع يومياً kWh (من دراسة الأداء)"
              inputMode="decimal"
              value={form.expected}
              onChange={set("expected")}
            />
            {msg && (
              <p role="status" className="text-sm">
                {msg}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={!form.stationId || tryIt.isPending}
                onClick={() => tryIt.mutate()}
              >
                {tryIt.isPending ? "جارٍ..." : "اختبار الربط"}
              </Button>
              <Button
                disabled={!form.stationId || !form.phone || keep.isPending}
                onClick={() => keep.mutate()}
              >
                حفظ
              </Button>
            </div>
          </div>
        </div>
      )}
      {sel && d && (
        <div className="station-screen fixed inset-0 z-50 overflow-y-auto bg-background p-4 lg:p-6">
          <StationDisplay>
            <div className="mx-auto grid max-w-2xl gap-3 lg:max-w-none">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <StationMark
                    name={sel.customer_name || sel.station_id}
                    brand={stationBrand(sel.brand)}
                    size="lg"
                  />
                  <h2 className="min-w-0 break-words font-bold">
                    {sel.customer_name || sel.customer_phone}
                  </h2>
                  <StationNameEditor key={`name:${sel.id}`} pw={pw} id={sel.id} name={sel.customer_name || sel.station_id} />
                </div>
                <Button variant="ghost" className="shrink-0" onClick={closeStation}>
                  إغلاق
                </Button>
              </div>
              <StationView
                brand={stationBrand(sel.brand)}
                systemId={sel.id}
                pw={pw}
                publicRead={readOnly}
                name={sel.customer_name || sel.station_id}
                customer={sel.customer_phone || undefined}
                tariff={Number(sel.tariff_per_kwh)}
                expectedDaily={
                  sel.expected_daily_kwh == null ? null : Number(sel.expected_daily_kwh)
                }
              />
              {!readOnly && (
                <StationCustomerLink
                  key={sel.id}
                  pw={pw}
                  system={sel}
                  onSaved={() => {
                    void q.refetch();
                  }}
                />
              )}
              {!readOnly && (
                <StationPortalShare
                  key={`portal:${sel.id}`}
                  pw={pw}
                  systemId={sel.id}
                  phone={sel.customer_phone}
                />
              )}
              {!readOnly && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (confirm("إلغاء ربط هذه المنظومة؟")) del.mutate(sel.id);
                  }}
                >
                  إلغاء الربط
                </Button>
              )}
            </div>
          </StationDisplay>
        </div>
      )}
    </div>
  );
}
