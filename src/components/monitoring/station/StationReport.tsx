import { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileActions } from "@/components/FileActions";
import { HtmlZoomView } from "@/components/HtmlZoomView";
import { stationState } from "@/lib/telemetry/alerts";
import { useBackLayer } from "@/lib/use-back-layer";
import { downloadBlob, pdfBlob } from "@/lib/file-share";
import type { Device, StationOverview } from "@/lib/telemetry/solis.server";
import { PowerFlow } from "./PowerFlow";
import { InverterReadings } from "./InverterReadings";
import logoAsset from "@/assets/actes-logo.png.asset.json";
const logo = logoAsset.url;

import { stationText } from "./station-units";

type Alarm = { message: string; level: number };
const fmt = stationText;

function ReportBody({
  o,
  devices,
  devicesKnown,
  alarms,
  alarmsKnown,
  source,
  preparedAt,
}: {
  source: string;
  o: StationOverview;
  devices: Device[];
  devicesKnown: boolean;
  alarms: Alarm[];
  alarmsKnown: boolean;
  preparedAt: string;
}) {
  const state = stationState(
    {
      ts: o.updatedAt || "",
      load_kw: o.loadKw,
      pv_kw: o.powerKw,
      grid_kw: o.gridKw,
      battery_kw: o.batteryKw,
      gen_kw: o.genKw,
      soc: o.soc,
      battery_v: null,
      day_pv_kwh: o.dayKwh,
    },
    o.updatedAt,
    alarms.some((a) => a.level >= 3),
  );
  const date =
    o.updatedAt && Number.isFinite(Date.parse(o.updatedAt)) ? new Date(o.updatedAt) : null;
  const section = (title: string, rows: [string, string][]) => (
    <section className="report-block">
      <h2>{title}</h2>
      <div className={`report-grid ${rows.length === 5 ? "report-grid-five" : ""}`}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b dir="ltr">{value}</b>
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <article className="station-report" dir="rtl">
      <img className="report-watermark" src={logo} alt="" aria-hidden="true" />
      <header>
        <div>
          <p className="report-eyebrow">ACTES · متابعة أنظمة الطاقة</p>
          <h1>تقرير حالة المنظومة</h1>
          <h2>{o.name}</h2>
          <p>{o.address || "الموقع غير مسجل"}</p>
        </div>
        <img src={logo} alt="ACTES" />
      </header>
      <div className="report-meta">
        <div>
          <span>مصدر القراءات</span>
          <b dir="ltr">{source}</b>
        </div>
        <div>
          <span>تاريخ القراءة · اليمن</span>
          <b dir="ltr">
            {date ? date.toLocaleDateString("en-GB", { timeZone: "Asia/Aden" }) : "—"}
          </b>
        </div>
        <div>
          <span>وقت القراءة · اليمن</span>
          <b dir="ltr">
            {date
              ? date.toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Aden",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}
          </b>
        </div>
        <div>
          <span>قدرة المنظومة</span>
          <b dir="ltr">{fmt(o.capacityKwp, "kWp")}</b>
        </div>
      </div>
      <div className={`report-status report-status-${state}`}>
        <b>{state === "ok" ? "تعمل" : state === "alert" ? "تنبيه" : "متوقفة"}</b>
        <span>
          {state === "ok"
            ? "حالة تشغيلية وفق آخر قراءة مسجلة"
            : state === "alert"
              ? "يوجد تنبيه يستدعي المراجعة"
              : "لا توجد قراءة حديثة تثبت التشغيل"}
        </span>
      </div>
      <div className="report-overview">
        <section className="report-flow">
          <PowerFlow
            report
            source={source}
            updatedAt={o.updatedAt}
            pvKw={o.powerKw}
            loadKw={o.loadKw}
            gridKw={o.gridKw}
            batteryKw={o.batteryKw}
            genKw={o.genKw}
            soc={o.soc}
            state={o.state}
            alarmsKnown={alarmsKnown}
          />
        </section>
        <aside>
          <h2>ملخص القراءة</h2>
          <div className="report-highlights">
            <div>
              <span>استهلاك الأحمال</span>
              <b dir="ltr">{fmt(o.loadKw, "kW")}</b>
            </div>
            <div>
              <span>توليد الألواح الآن</span>
              <b dir="ltr">{fmt(o.powerKw, "kW")}</b>
            </div>
            <div>
              <span>مستوى شحن البطارية</span>
              <b dir="ltr">{fmt(o.soc, "%")}</b>
            </div>
            <div>
              <span>حالة البطارية</span>
              <b>
                {o.batteryKw == null
                  ? "غير متاحة"
                  : o.batteryKw < 0
                    ? "تفريغ لتغذية المنظومة"
                    : o.batteryKw > 0
                      ? "قيد الشحن"
                      : "خاملة"}
              </b>
            </div>
          </div>
          <p className="report-note">
            الأسهم تبين اتجاه الطاقة المقاس، والخطوط الرمادية تعني مساراً خاملاً أو قراءة غير متاحة.
          </p>
          <h2>التنبيهات النشطة · {alarmsKnown ? alarms.length : "—"}</h2>
          <div className="report-alerts">
            {!alarmsKnown ? (
              <p>تفاصيل التنبيهات غير متاحة</p>
            ) : !alarms.length ? (
              <p>لا توجد تنبيهات نشطة</p>
            ) : (
              <>
                <p>{alarms.map((a) => a.message).join(" · ")}</p>
              </>
            )}
          </div>
        </aside>
      </div>
      {section("الإنتاج الشمسي", [
        ["اليوم", fmt(o.dayKwh, "kWh")],
        ["الشهر", fmt(o.monthKwh, "kWh")],
        ["السنة", fmt(o.yearKwh, "kWh")],
        ["الإجمالي", fmt(o.totalKwh, "kWh")],
      ])}
      {section("حصيلة الطاقة اليوم", [
        ["استهلاك الأحمال", fmt(o.dayLoadKwh, "kWh")],
        ["شراء من الشبكة", fmt(o.dayGridBuyKwh, "kWh")],
        ["تصدير للشبكة", fmt(o.dayGridSellKwh, "kWh")],
        ["شحن البطارية", fmt(o.dayBatChargeKwh, "kWh")],
        ["تفريغ البطارية", fmt(o.dayBatDischargeKwh, "kWh")],
      ])}
      <div className="report-block">
        <InverterReadings devices={devices} source={source} known={devicesKnown} />
      </div>
      <footer>
        <span>«—» تعني غير متاح، وليس صفراً · الحالة تخص وقت القراءة</span>
        <span>إعداد {preparedAt}</span>
      </footer>
    </article>
  );
}

/** Resolve semantic browser colors into RGB supported by the existing vector renderer. */
function reportCss() {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("تعذر تجهيز ألوان التقرير");
  const vars = [
    "background",
    "foreground",
    "card",
    "muted",
    "muted-foreground",
    "border",
    "primary",
    "destructive",
    "flow-solar",
    "flow-battery",
    "flow-grid",
    "flow-load",
    "flow-gen",
    "flow-panel",
    "flow-warning",
    "flow-low",
  ];
  // Read the project's light tokens synchronously, restoring the screen before any paint.
  const root = document.documentElement,
    wasDark = root.classList.contains("dark");
  let tokens = "";
  try {
    root.classList.remove("dark");
    const style = getComputedStyle(root);
    tokens = vars
      .map((key) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = style.getPropertyValue(`--${key}`).trim();
        ctx.fillRect(0, 0, 1, 1);
        const p = ctx.getImageData(0, 0, 1, 1).data;
        return `--${key}:rgb(${p[0]},${p[1]},${p[2]});`;
      })
      .join("");
  } finally {
    if (wasDark) root.classList.add("dark");
  }
  const flow: string[] = [];
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules)
        if (
          rule instanceof CSSStyleRule &&
          /(?:^|[ ,])\.(?:flow-|energy-flow)/.test(rule.selectorText)
        )
          flow.push(rule.cssText);
    } catch {
      /* cross-origin sheets are optional */
    }
  }
  return `:root{${tokens}--flow-glass:var(--card);--flow-shadow:none}*{box-sizing:border-box}body{margin:0;color:var(--foreground);background:var(--background);font-family:Cairo,sans-serif;letter-spacing:0}${flow.join("\n")}
.inverter-readings h3{font-size:13px;margin:0 0 6px}.inverter-readings>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.inverter-reading{border:1px solid var(--border);border-radius:6px;padding:8px}.inverter-reading>div:first-child{display:flex;justify-content:space-between;gap:8px}.inverter-reading>div:first-child b,.inverter-reading>div:first-child span{display:block;font-size:10px;overflow-wrap:anywhere}.inverter-values{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:12px}.inverter-values span{display:block;font-size:11px;line-height:1.7;color:var(--muted-foreground)}.inverter-values b{display:block;font-size:15px;line-height:1.7;text-align:right;margin-top:4px;white-space:nowrap}.inverter-readings p{font-size:9px}.station-report{position:relative;isolation:isolate;width:840px;padding:28px 32px;background:var(--card)}.report-watermark{position:absolute;left:25%;top:32%;width:50%;height:220px;object-fit:contain;opacity:0.055;z-index:-1;pointer-events:none}header{display:flex;justify-content:space-between;gap:20px;align-items:center;border-bottom:3px solid var(--primary);padding-bottom:14px}header>div{min-width:0}header img{width:128px;height:76px;object-fit:contain;flex-shrink:0}h1{font-size:26px;line-height:1.4;margin:2px 0 8px;font-weight:800}h2{font-size:15px;line-height:1.5;margin:0 0 8px;font-weight:800}header h2{font-size:19px}p{font-size:12px;line-height:1.7;margin:3px 0;overflow-wrap:anywhere}.report-eyebrow{font-size:10px;font-weight:700;color:var(--primary)}.report-meta{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:12px 0}.report-meta span,.report-grid span,.report-highlights span{display:block;font-size:11px;color:var(--muted-foreground)}.report-meta b{display:block;font-size:13px;text-align:right;margin-top:3px}.report-status{display:flex;align-items:center;gap:16px;border:1px solid var(--border);border-radius:8px;padding:9px 12px;font-size:12px;margin-bottom:14px}.report-status b{font-size:16px}.report-status-ok{color:var(--flow-battery);background:color-mix(in srgb,var(--flow-battery) 9%,var(--card))}.report-status-alert{color:var(--destructive);background:var(--muted)}.report-status-offline{color:var(--muted-foreground);background:var(--muted)}.report-overview{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:24px;margin-bottom:22px}.report-flow{border:1px solid var(--border);border-radius:10px;padding:12px}.flow-scene{max-width:420px;margin:0 auto}.flow-heading{padding:0 0 8px;font-size:13px}.flow-heading-note{font-size:10px}.flow-node-value{font-size:14px;line-height:1.5;font-weight:800;white-space:nowrap}.flow-node-label{line-height:1.5}.flow-node{gap:3px;padding:4px 2px}.flow-node-sub{font-size:10px;line-height:1.5}.flow-charge-level{font-size:9px;gap:2px}.flow-charge-level b{font-size:11px}.flow-node-label{font-size:13px;font-weight:700;color:var(--foreground)}.flow-node,.flow-inverter-art{box-shadow:none;background:var(--card)}.flow-summary{margin-top:8px;padding-top:8px;font-size:11px}.flow-summary .flow-readings{display:none}.flow-source-list{padding:3px 0}.report-highlights{display:grid;gap:7px}.report-highlights>div{border-bottom:1px solid var(--border);padding:4px 0 8px}.report-highlights b{display:block;font-size:22px;line-height:1.4;text-align:right;margin-top:3px}.report-highlights>div:last-child b{font-size:14px}.report-note{font-size:10px;color:var(--muted-foreground);margin:12px 0}.report-alerts{border:1px solid var(--border);background:var(--muted);padding:8px;border-radius:6px}.report-alerts p{font-size:11px}.report-block{margin-bottom:22px}.report-grid>div,.report-meta>div,.inverter-values>div{min-width:0}.report-grid span,.report-meta span{line-height:1.8;overflow-wrap:anywhere}.report-meta b{line-height:1.7}.report-flow,.report-grid>div{background:transparent}.inverter-reading{break-inside:avoid}.report-status span{line-height:1.8}.report-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.report-grid-five{grid-template-columns:repeat(3,minmax(0,1fr))}.report-grid>div{padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--card)}.report-grid b{display:block;font-size:17px;font-weight:800;line-height:1.7;text-align:right;margin-top:8px;white-space:nowrap}footer{display:flex;justify-content:space-between;gap:12px;font-size:9px;border-top:2px solid var(--primary);padding-top:10px;color:var(--muted-foreground)}@media(prefers-reduced-motion:reduce){.flow-particle{display:none}}
`;
}

const EMPTY_DEVICES: Device[] = [];
export function StationReport({
  o,
  devices = EMPTY_DEVICES,
  devicesKnown = false,
  alarms,
  alarmsKnown,
  onClose,
  source = "SolisCloud",
  autoDownload = false,
}: {
  source?: string;
  devices?: Device[];
  devicesKnown?: boolean;
  o: StationOverview;
  alarms: Alarm[];
  alarmsKnown: boolean;
  onClose: () => void;
  autoDownload?: boolean;
}) {
  useBackLayer(true, onClose);
  const [file, setFile] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  useEffect(() => {
    let dead = false,
      url = "";
    void (async () => {
      try {
        const { cairoFontCss, vectorFlowPdf } = await import("@/lib/dom-pdf");
        const markup = renderToStaticMarkup(
          <ReportBody
            source={source}
            o={o}
            devices={devices}
            devicesKnown={devicesKnown}
            alarms={alarms}
            alarmsKnown={alarmsKnown}
            preparedAt={new Date().toLocaleString("en-GB", {
              timeZone: "Asia/Aden",
              dateStyle: "short",
              timeStyle: "short",
            })}
          />,
        );
        const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${cairoFontCss()}${reportCss()}</style></head><body>${markup}</body></html>`;
        if (!dead) setPreview(html);
        const pdfHtml = html
          .replace(/<img[^>]*class="report-watermark"[^>]*>/g, "")
          .replace("</style>", ".flow-particle{display:none}*{animation:none!important}</style>")
          .replace(/<animateMotion[^>]*><\/animateMotion>/g, "");
        const blob = pdfBlob(
          await vectorFlowPdf(pdfHtml, {
            width: 840,
            root: ".station-report",
            breakAt: ".report-block, .inverter-reading, .report-overview",
            mx: 8,
            my: 12,
            singlePage: false,
            watermark: true,
            pageNumbers: true,
          }),
        );
        if (dead) return;
        url = URL.createObjectURL(blob);
        setFile({ blob, url });
        if (autoDownload) downloadBlob(blob, `تقرير ${o.name.replace(/[\\/]/g, "-")}.pdf`);
      } catch {
        if (!dead) setError("تعذر تجهيز التقرير، أغلق النافذة وأعد المحاولة");
      }
    })();
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [o, devices, devicesKnown, alarms, alarmsKnown, source, autoDownload]);
  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-background"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="تقرير المحطة"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="text-sm font-bold">تقرير المحطة</h2>
        <Button variant="ghost" size="icon" aria-label="إغلاق التقرير" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </div>
      {preview ? (
        <HtmlZoomView title="تقرير حالة المنظومة" html={preview} />
      ) : (
        <div className="grid flex-1 place-items-center p-4" role="status">
          {error || "جارٍ تجهيز تقرير المحطة..."}
        </div>
      )}
      <FileActions
        blob={file?.blob}
        name={`تقرير ${o.name.replace(/[\\/]/g, "-")}.pdf`}
        error={error}
      />
    </div>
  );
}
