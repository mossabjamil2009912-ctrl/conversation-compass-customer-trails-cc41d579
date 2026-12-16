import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MapPin, ShieldCheck, Sun, TriangleAlert, Zap } from "lucide-react";
import { nocWorkingPages, type nocSummary } from "@/lib/noc";
import { nocTickerDuration, nocTickerFonts } from "@/lib/noc-presentation";
import { nocTickerPoints } from "@/lib/noc-ticker";
import { animateNocCards } from "@/lib/noc-transitions";
import { animateNocMapLocations } from "@/lib/noc-map-transitions";
import { NocTickerTypography } from "./NocTickerTypography";
import { PowerFlow } from "./station/PowerFlow";
import { NocMapViewport } from "./NocMapViewport";
import { NocCityLabel } from "./NocCityLabel";
import { useNocPresentationValue } from "./NocPresentationSync";
import { NocEditable } from "./NocEditable";
import mapImg from "@/assets/yemen-transparent.png.asset.json";
import agencyLogos from "@/assets/actes-agency-logos-transparent.png.asset.json";
import tickerLogo from "@/assets/actes-ticker-logo.png.asset.json";

type Summary = ReturnType<typeof nocSummary>;
type Row = Summary["rows"][number];

const FLOW_BACKGROUND_PRESETS = [
  { color: "#f5df9b", label: "١ — ذهبي شمسي" },
  { color: "#d4d6d8", label: "٢ — رمادي أكتس" },
  { color: "#b8cee5", label: "٣ — أزرق الألواح" },
  { color: "#ead8b8", label: "٤ — رملي دافئ" },
  { color: "#e4e9ef", label: "٥ — فضي مضيء" },
  { color: "#d3effa", label: "٦ — سماوي فاتح" },
  { color: "#d6f0e2", label: "٧ — نعناعي فاتح" },
  { color: "#f7efdf", label: "٨ — لؤلؤي دافئ" },
] as const;

// Coordinates refer to the original 4:3 asset; the display crops only vertical transparent margins.
const CITY_POINTS: [string, number, number][] = [
  ["صعدة", 20, 33],
  ["حجة", 17, 42],
  ["عمران", 22, 45],
  ["أمانة العاصمة", 23, 52],
  ["صنعاء", 27, 55],
  ["الحديدة", 15, 55],
  ["مأرب", 33, 46],
  ["ذمار", 24, 60],
  ["إب", 22, 66],
  ["تعز", 19, 72],
  ["عدن", 29, 76],
  ["حضرموت", 63, 41],
  ["المحويت", 19, 48],
  ["الجوف", 32, 35],
  ["البيضاء", 34, 62],
  ["شبوة", 45, 59],
  ["أبين", 37, 70],
  ["لحج", 26, 71],
  ["الضالع", 27, 66],
  ["ريمة", 18, 58],
  ["المهرة", 84, 29],
  ["سقطرى", 87, 76],
];
const CITY_ALIASES: Record<string, string> = {
  "امانة العاصمة": "أمانة العاصمة",
  "أمانة العاصمة": "أمانة العاصمة",
  "صنعاء العاصمة": "أمانة العاصمة",
  اب: "إب",
  عمرن: "عمران",
  المكلا: "حضرموت",
  سيئون: "حضرموت",
  باجل: "الحديدة",
  خمر: "عمران",
};
/** Governorate-only display; saved station/locality names remain unchanged. */
export function mapCity(raw: string): { point: string; label: string } | null {
  const parts = raw
    .trim()
    .replace(/\s*[_-]\s*/g, "-")
    .split("-");
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]?.trim() ?? "";
    const canonical = CITY_ALIASES[part] ?? part;
    if (!canonical) continue;
    const hit = CITY_POINTS.find(([name]) => canonical.includes(name));
    if (hit) return { point: hit[0], label: hit[0] };
  }
  return null;
}

function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current,
      t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1200);
      const v = start + (target - start) * (1 - (1 - k) ** 3);
      setValue(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

export function NocShowcase({
  summary,
  paused,
  live,
  onFocus,
  cardCount = 4,
}: {
  summary: Summary;
  paused: boolean;
  live: boolean;
  onFocus: (id: string) => void;
  cardCount?: number;
}) {
  const pages = nocWorkingPages(summary.rows, cardCount);
  const working = pages.flat();
  const [cardView, setCardView] = useNocPresentationValue("cardView");
  const [cardBorderColor] = useNocPresentationValue("cardBorderColor");
  const [cardBackground] = useNocPresentationValue("cardBackground");
  const [stationTransition] = useNocPresentationValue("stationTransition");
  const [stationTransitionSpeed] = useNocPresentationValue("stationTransitionSpeed");
  const cardGrid = useRef<HTMLDivElement>(null);
  const [mapTransition] = useNocPresentationValue("mapTransition");
  const [mapTransitionSpeed] = useNocPresentationValue("mapTransitionSpeed");
  const mapLocations = useRef<HTMLDivElement>(null);
  const [tickerTitle] = useNocPresentationValue("tickerTitle");
  const [tickerHeadingStyle] = useNocPresentationValue("tickerHeadingStyle");
  const [tickerText] = useNocPresentationValue("tickerText");
  const [tickerSpeed, setTickerSpeed] = useNocPresentationValue("tickerSpeed");
  const [tickerFont] = useNocPresentationValue("tickerFont");
  const [tickerFontSize] = useNocPresentationValue("tickerFontSize");
  const [tickerBold] = useNocPresentationValue("tickerBold");
  const [tickerPaused, setTickerPaused] = useState(false);
  const tickerPoints = nocTickerPoints(tickerText);
  const [flowView, setFlowView] = useNocPresentationValue("flowView");
  const [flowBackground, setFlowBackground] = useNocPresentationValue("flowBackground");
  const [hideFlowFrames, setHideFlowFrames] = useNocPresentationValue("hideFlowFrames");
  const [cityColor, setCityColor] = useNocPresentationValue("cityColor");
  const [page, setPage] = useState(0);
  const [editing, setEditingCount] = useState(0);
  const setEditing = useCallback(
    (open: boolean) => setEditingCount((n) => Math.max(0, n + (open ? 1 : -1))),
    [],
  );
  const [playing, setPlaying] = useState(false);
  const current = pages.length ? page % pages.length : 0;
  useEffect(() => {
    const cards = [...(cardGrid.current?.querySelectorAll<HTMLElement>(".noc-show-card") ?? [])];
    const animations = animateNocCards(cards, stationTransition, page, stationTransitionSpeed);
    return () => animations.forEach((animation) => animation.cancel());
  }, [current, page, cardCount, stationTransition, stationTransitionSpeed]);
  useEffect(() => {
    const locations = [...(mapLocations.current?.querySelectorAll<HTMLElement>(".noc-map-city") ?? [])];
    const animations = animateNocMapLocations(locations, mapTransition, page, mapTransitionSpeed);
    return () => animations.forEach((animation) => animation.cancel());
  }, [current, page, cardCount, mapTransition, mapTransitionSpeed]);
  useEffect(() => {
    setPage(0);
  }, [cardCount]);
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (paused || editing || !playing || pages.length < 2) return;
    const id = setInterval(() => setPage((p) => (p + 1) % pages.length), 10_000);
    return () => clearInterval(id);
  }, [paused, editing, playing, pages.length, cardCount]);
  const total = useCountUp((summary.pv ?? 0) / 1000);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const cards: Row[] = pages[current] ?? [];
  // Only the currently displayed stations light up their cities.
  const activeCities = cards.map((s) => mapCity(s.city ?? "")).filter((c) => c != null);
  const critical = summary.critical;
  return (
    <>
      <div className="noc-show-scroll">
        <section className="noc-show" aria-label="عرض المحطات العاملة">
          <div className="noc-show-clock">
            <NocEditable name="Live" onEditingChange={setEditing}>
              <span className={live ? "noc-live is-on" : "noc-live"}>Live</span>
            </NocEditable>
            <NocEditable name="الوقت" onEditingChange={setEditing}>
              <time dir="ltr">
                {new Intl.DateTimeFormat("en-GB", {
                  timeZone: "Asia/Aden",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                }).format(clock)}
              </time>
            </NocEditable>
          </div>
          <div className="noc-show-top">
            <NocEditable name="القدرة الإنتاجية اللحظية" onEditingChange={setEditing}>
              <article className="noc-glass noc-show-total">
                <span>
                  <Zap size={34} className="noc-bolt" /> القدرة الإنتاجية اللحظية
                </span>
                <strong>
                  <bdi>{summary.pv == null ? "—" : total.toFixed(2)}</bdi> <small>MW</small>
                </strong>
                <em>طاقة مستدامة .. لحياة أفضل</em>
              </article>
            </NocEditable>
            <NocMapViewport>
              <img
                src={mapImg.url}
                alt="خريطة اليمن ومحطات أكتس"
                width={1448}
                height={1086}
                fetchPriority="high"
              />
              <div ref={mapLocations} className="noc-map-locations" data-map-transition={mapTransition} aria-label="مواقع المحطات المعروضة">
              {CITY_POINTS.map(([name, x, y]) => {
                const hits = activeCities.filter((c) => c.point === name);
                const active = hits.length > 0;
                // Only cities of the stations on screen are drawn.
                if (!active) return null;
                return (
                  <span
                    key={name}
                    className={`noc-map-city is-active${name === "أمانة العاصمة" ? " noc-map-capital" : name === "صنعاء" ? " noc-map-sanaa" : name === "الحديدة" ? " noc-map-hodeidah" : ""}`}
                    style={{ left: `${x}%`, top: `${(y - 12.5) / 0.75}%` }}
                  >
                    <i />
                    <span className="noc-map-arrival-halo" aria-hidden="true" />
                    <NocCityLabel
                      name={name}
                      color={cityColor}
                      onColorChange={setCityColor}
                      onEditingChange={setEditing}
                    />
                  </span>
                );
              })}
              </div>
            </NocMapViewport>
            <NocEditable name="إنتاج الطاقة اليوم" onEditingChange={setEditing}>
              <article className="noc-glass noc-show-total noc-show-daily">
                <span>
                  <Sun size={34} className="noc-bolt" /> إنتاج الطاقة اليوم
                </span>
                <strong>
                  <bdi>{summary.daily == null ? "—" : (summary.daily / 1000).toFixed(2)}</bdi>{" "}
                  <small>MWh</small>
                </strong>
                <em>
                  {summary.daily == null ? "لا توجد قراءات اليوم" : "طاقة مستدامة .. لحياة أفضل"}
                </em>
              </article>
            </NocEditable>
          </div>
          <div
            className="noc-show-cards"
            ref={cardGrid}
            data-transition={stationTransition}
            aria-label="المحطات العاملة المعروضة"
            style={{
              gridTemplateColumns: `repeat(${cardCount}, minmax(0, 1fr))`,
              "--noc-card-border": cardBorderColor,
              "--noc-card-background": cardBackground ?? "transparent",
            } as CSSProperties}
          >
            {Array.from({ length: cardCount }, (_, index) => {
              const s = cards[index];
              return (
                <NocEditable
                  key={index}
                  name={`بطاقة المحطة ${index + 1}`}
                  onEditingChange={setEditing}
                  sharedView={cardView}
                  onViewChange={setCardView}
                  stretch
                >
                  {s ? (
                    <article className={`noc-glass noc-show-card station-${s.brand}`}>
                      <header>
                        <MapPin size={18} />
                        <h3>{s.name}</h3>
                        {s.vital && <ShieldCheck size={16} />}
                      </header>
                      <NocEditable
                        name={`مخطط التدفق ${index + 1}`}
                        onEditingChange={setEditing}
                        sharedView={flowView}
                        onViewChange={setFlowView}
                        stretch
                        tools={
                          <div className="noc-flow-appearance-tools">
                            <label>
                              <span>نماذج لون خلفية التدفق</span>
                              <select
                                aria-label="نماذج لون خلفية التدفق"
                                value={
                                  flowBackground === null
                                    ? "original"
                                    : FLOW_BACKGROUND_PRESETS.find(
                                        ({ color }) => color === flowBackground.toLowerCase(),
                                      )?.color ?? "custom"
                                }
                                onChange={(e) => {
                                  const value = e.target.value;
                                  if (value === "original") setFlowBackground(null);
                                  else setFlowBackground(value === "custom" ? "#ffffff" : value);
                                }}
                              >
                                <option value="original">الخلفية الأصلية</option>
                                {FLOW_BACKGROUND_PRESETS.map(({ color, label }) => (
                                  <option key={color} value={color}>{label}</option>
                                ))}
                                <option value="custom">أي لون مخصص</option>
                              </select>
                            </label>
                            <label>
                              <span>لون خلفية مخطط التدفق</span>
                              <input
                                type="color"
                                aria-label="لون خلفية مخطط التدفق"
                                value={flowBackground ?? "#ffffff"}
                                onChange={(e) => setFlowBackground(e.target.value)}
                              />
                            </label>
                            <label>
                              <span>رمز لون الخلفية</span>
                              <input
                                aria-label="رمز لون خلفية مخطط التدفق"
                                key={flowBackground}
                                defaultValue={flowBackground ?? ""}
                                placeholder="#ffffff"
                                onChange={(e) => {
                                  if (/^#[0-9a-f]{6}$/i.test(e.target.value))
                                    setFlowBackground(e.target.value);
                                }}
                              />
                            </label>
                            <label>
                              <input
                                type="checkbox"
                                checked={hideFlowFrames}
                                onChange={(e) => setHideFlowFrames(e.target.checked)}
                              />
                              <span>إخفاء إطارات مخطط التدفق</span>
                            </label>
                            <button type="button" onClick={() => setFlowBackground(null)}>
                              إعادة الخلفية الأصلية
                            </button>
                            <p>خيارات المظهر تحفظ وتطبق على جميع الأجهزة</p>
                          </div>
                        }
                      >
                        <button
                          type="button"
                          className={`noc-show-flow station-screen station-view station-${s.brand}${hideFlowFrames ? " noc-flow-frameless" : ""}`}
                          style={flowBackground ? { backgroundColor: flowBackground } : {}}
                          aria-label={`تكبير مخطط ${s.name}`}
                          onClick={() => onFocus(s.id)}
                        >
                          <PowerFlow
                            compact
                            pvKw={s.pv}
                            loadKw={s.load}
                            gridKw={s.fresh ? (s.reading?.grid_kw ?? null) : null}
                            batteryKw={s.fresh ? (s.reading?.battery_kw ?? null) : null}
                            genKw={null}
                            soc={s.reading?.soc ?? null}
                            updatedAt={s.reading?.ts ?? null}
                          />
                        </button>
                      </NocEditable>
                      <footer>
                        <span className="noc-show-online">
                          <i /> {s.fresh ? "تعمل" : "تعمل حسب آخر قراءة"}
                        </span>
                        <NocCityLabel
                          name={s.city || "مدينة غير مصنفة"}
                          color="var(--actes-ink)"
                          pickerColor={cityColor}
                          onColorChange={setCityColor}
                          onEditingChange={setEditing}
                        />
                      </footer>
                    </article>
                  ) : (
                    <article style={{ display: "none" }} />
                  )}
                </NocEditable>
              );
            })}
            {!cards.length && (
              <p className="noc-show-empty">
                {live
                  ? "لا توجد محطات مصنفة تعمل حسب آخر القراءات."
                  : "جارٍ جلب القراءات الحية من المحطات..."}
              </p>
            )}
          </div>
          {pages.length > 1 && (
            <div className="noc-show-dots" aria-label="صفحات المحطات">
              {pages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`الصفحة ${i + 1}`}
                  aria-current={i === current}
                  onClick={() => {
                    setPage(i);
                    setPlaying(false);
                  }}
                />
              ))}
            </div>
          )}
          <NocEditable name="شريط التنبيهات" onEditingChange={setEditing} tools={
            <>
              <NocTickerTypography />
              <label>
                سرعة النص {Math.round(tickerSpeed * 100)}٪
                <input aria-label="سرعة النص المتحرك" type="range" min="25" max="200" step="25"
                  value={Math.round(tickerSpeed * 100)}
                  onChange={(e) => setTickerSpeed(Number(e.target.value) / 100)} />
              </label>
              <div className="noc-element-buttons">
                <button type="button" onClick={() => setTickerSpeed(Math.max(0.25, tickerSpeed - 0.25))}>أبطأ</button>
                <button type="button" onClick={() => setTickerSpeed(Math.min(2, tickerSpeed + 0.25))}>أسرع</button>
                <button type="button" onClick={() => setTickerSpeed(0.5)}>السرعة البطيئة الأصلية</button>
                <button type="button" onClick={() => setTickerPaused((value) => !value)}>{tickerPaused ? "تشغيل حركة النص" : "إيقاف حركة النص"}</button>
              </div>
            </>
          }>
            <div className={`noc-show-ticker ${critical.length ? "is-alert" : ""}`} role="status">
              <b className={tickerHeadingStyle === "logo" ? "noc-ticker-heading-logo" : ""} data-testid="noc-ticker-heading">
                {tickerHeadingStyle === "logo" ? <img src={tickerLogo.url} width={272} height={128} alt="شعار أكتس" /> : tickerTitle}
              </b>
              <div>
                <span data-testid="noc-ticker-text" className="noc-ticker-track" style={{ fontFamily: nocTickerFonts[tickerFont].family, fontSize: `${tickerFontSize}px`, fontWeight: tickerBold ? 700 : 400, animationDuration: `${nocTickerDuration(tickerPoints.join(" "), tickerSpeed)}s`, animationPlayState: tickerPaused ? "paused" : "running" }}>
                  {tickerPoints.map((point, index) => (
                    <span key={`${index}-${point.slice(0, 16)}`} className="noc-ticker-point">
                      {index === 1 ? point.split(/[—:]/)[0]?.trim() : point}
                      {index === 1 && (
                        <img className="noc-ticker-agency-logos" src={agencyLogos.url} width={871} height={48} alt="شعارات الوكالات المعتمدة: LiPower، Suntech، Pylontech، HiTHIUM، Sunways، Top Cable، Sinexcel" />
                      )}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </NocEditable>
        </section>
      </div>
    </>
  );
}
