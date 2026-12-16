import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  BellOff,
  Maximize,
  Minimize,
  RefreshCw,
  Settings,
  ShieldCheck,
  MapPin,
  Zap,
  Sun,
  ArrowRight,
  Volume2,
  Play,
  Pause,
  LogOut,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getNoc, refreshNoc, saveNocMetadata } from "@/lib/noc.functions";
import { nocSummary, type NocStation } from "@/lib/noc";
import { defaultNocPresentation } from "@/lib/noc-presentation";
import logo from "@/assets/actes-wallboard-transparent.png.asset.json";
import { NocStationFlow } from "./NocStationFlow";
import { NocShowcase } from "./NocShowcase";
import { NocPresentationSync, NocPresentationStatus, useNocPresentationValue } from "./NocPresentationSync";
import { NocEditable } from "./NocEditable";
import { StationNameEditor } from "./StationNameEditor";
import { NocVisibilitySettings } from "./NocVisibilitySettings";
import { NocMusicSettings } from "./NocMusicSettings";
import { NocTickerTypography } from "./NocTickerTypography";
import { NocTransitionSettings } from "./NocTransitionSettings";
import { NocMapTransitionSettings } from "./NocMapTransitionSettings";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { NocEditAccess, NocEditSettings, useNocEditAccess } from "./NocEditAccess";

type Snapshot = { stations: NocStation[]; fetchedAt: string };
const number = (v: number | null, scale = 1) =>
  v == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(v / scale);
const time = (ts: string | null) =>
  ts && Number.isFinite(Date.parse(ts))
    ? new Intl.DateTimeFormat("ar", {
        timeZone: "Asia/Aden",
        hour: "2-digit",
        minute: "2-digit",
        day: "numeric",
        month: "short",
      }).format(new Date(ts))
    : "لا توجد قراءة";
export function NocWallboard(props: { pw: string; initial: Snapshot; onLogout: () => void }) {
  return (
    <NocEditAccess><NocPresentationSync>
      <NocWallboardContent {...props} />
    </NocPresentationSync></NocEditAccess>
  );
}
function NocWallboardContent({
  pw,
  initial,
  onLogout,
}: {
  pw: string;
  initial: Snapshot;
  onLogout: () => void;
}) {
  const { enabled } = useNocEditAccess();
  const get = useServerFn(getNoc),
    save = useServerFn(saveNocMetadata),
    qc = useQueryClient();
  const [paused, setPaused] = useState(false),
    [settings, setSettings] = useState(false),
    [viewport, setViewport] = useState({ fit: 1, width: 1180, height: 820 }),
    [sound, setSound] = useState(false),
    [full, setFull] = useState(false);
  const [cardCount, setCardCount] = useNocPresentationValue("cardCount");
  const [cardBorderColor, setCardBorderColor] = useNocPresentationValue("cardBorderColor");
  const [cardBackground, setCardBackground] = useNocPresentationValue("cardBackground");
  const [tickerTitle, setTickerTitle] = useNocPresentationValue("tickerTitle");
  const [tickerHeadingStyle, setTickerHeadingStyle] = useNocPresentationValue("tickerHeadingStyle");
  const [tickerText, setTickerText] = useNocPresentationValue("tickerText");
  const [now, setNow] = useState(Date.parse(initial.fetchedAt)),
    [message, setMessage] = useState("");
  const [chosen, setChosen] = useState(""),
    [city, setCity] = useState(""),
    [vital, setVital] = useState(false);
  const [focused, setFocused] = useState<string | null>(null),
    [motion] = useState(true);
  const audio = useRef<AudioContext | null>(null),
    sounded = useRef(new Set<string>());
  const q = useQuery({
    queryKey: ["noc"],
    queryFn: () => get({ data: { pw } }),
    initialData: initial,
    meta: { private: true },
    retry: false,
    staleTime: 30_000,
    refetchInterval: paused ? false : 60_000,
    refetchIntervalInBackground: true,
  });
  const refresh = useServerFn(refreshNoc);
  // Live pull only while this screen is open; stops when hidden or closed.
  const live = useQuery({
    queryKey: ["noc-live"],
    queryFn: async () => {
      const snap = await refresh({ data: { pw } });
      qc.setQueryData(["noc"], snap);
      return snap.fetchedAt;
    },
    meta: { private: true },
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: paused ? false : 8 * 60_000,
    refetchIntervalInBackground: false,
  });
  const summary = nocSummary(q.data.stations, now);
  const selected = summary.rows.find((s) => s.id === focused);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10_000);
    setNow(Date.now());
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  useEffect(
    () => () => {
      const current = audio.current;
      audio.current = null;
      if (current && current.state !== "closed") void current.close().catch(() => {});
    },
    [],
  );
  const alarmIds = summary.critical
    .flatMap((s) =>
      s.alerts.filter((a) => a.kind === "fault" || a.kind === "offline").map((a) => a.id),
    )
    .sort()
    .join("|");
  useEffect(() => {
    if (!sound || !audio.current || !alarmIds) return;
    const ids = alarmIds.split("|"),
      fresh = ids.filter((id) => !sounded.current.has(id));
    if (!fresh.length) return;
    ids.forEach((id) => sounded.current.add(id));
    const context = audio.current;
    if (context.state !== "running") return;
    for (let i = 0; i < 2; i++) {
      const oscillator = context.createOscillator(),
        gain = context.createGain();
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.frequency.value = 660;
      const start = context.currentTime + i * 0.35;
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    }
  }, [alarmIds, sound]);
  const mutation = useMutation({
    mutationFn: () => save({ data: { pw, systemId: chosen, city, vital } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["noc"] });
      setMessage("تم حفظ تصنيف المحطة");
    },
    onError: () => setMessage("تعذر الحفظ؛ حاول مجدداً"),
  });
  const cities = [...new Set(summary.rows.map((s) => s.city || "غير مصنفة"))].sort((a, b) =>
    a.localeCompare(b, "ar"),
  );
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setMessage("");
    } catch {
      setMessage("تعذر ملء الشاشة؛ يمكنك استخدام F11 على الكمبيوتر.");
    }
  };
  const toggleSound = async () => {
    if (sound) {
      setSound(false);
      return;
    }
    try {
      audio.current ??= new AudioContext();
      await audio.current.resume();
      setSound(true);
    } catch {
      setMessage("الصوت غير متاح في هذا المتصفح");
    }
  };
  // Fit both axes, retaining a landscape canvas even on short or portrait screens.
  useEffect(() => {
    const update = () => {
      const width = document.documentElement.clientWidth;
      const height = window.visualViewport?.height ?? window.innerHeight;
      const fit = Math.min(1, width / 1180, height / 820);
      setViewport({
        fit,
        width: width / fit,
        height: width < 1180 ? Math.min(820, height / fit) : height / fit,
      });
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);
  return (
    <main
      style={{ zoom: viewport.fit, width: viewport.width, height: viewport.height }}
      className="noc-screen noc-visual noc-tv"
      dir="rtl"
      data-testid="noc-wallboard"
      data-motion={motion}
    >
      <header className="noc-tv-header">
        <NocEditable name="شعار أكتس">
          <div className="noc-tv-brand">
            <img src={logo.url} width={150} height={88} alt="أكتس ACTES" fetchPriority="high" />
            <div>
              <h1 className="sr-only">شاشة المحطات</h1>
            </div>
          </div>
        </NocEditable>
        <NocEditable name="عبارة الطاقة النظيفة">
          <div className="noc-tv-slogan">
            <b>نحو مستقبل بالطاقة النظيفة</b>
            <span dir="ltr">Powering The Future</span>
          </div>
        </NocEditable>
        <NocEditable name="أزرار الشاشة">
          <div className="noc-tv-tools">
            <button
              aria-label="تحديث الآن"
              disabled={live.isFetching}
              onClick={() => void live.refetch()}
            >
              <RefreshCw size={15} className={live.isFetching ? "animate-spin" : ""} />
            </button>
            <button
              aria-label={paused ? "استئناف التحديث" : "إيقاف التحديث مؤقتاً"}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              aria-label={sound ? "كتم صوت التنبيهات" : "تفعيل صوت التنبيهات"}
              aria-pressed={sound}
              onClick={() => void toggleSound()}
            >
              {sound ? <Volume2 size={15} /> : <BellOff size={15} />}
            </button>
            <button
              aria-label="إعدادات شاشة المحطات"
              aria-pressed={settings}
              onClick={() => setSettings(!settings)}
            >
              <Settings size={15} />
            </button>
            <button
              aria-label={full ? "الخروج من ملء الشاشة" : "ملء الشاشة"}
              onClick={() => void toggleFull()}
            >
              {full ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>
            <Link to="/" aria-label="الرئيسية">
              <ArrowRight size={15} />
            </Link>
            <button
              aria-label="خروج"
              onClick={() => {
                qc.removeQueries({ queryKey: ["noc"] });
                onLogout();
              }}
            >
              <LogOut size={15} />
            </button>
          </div>
        </NocEditable>
      </header>
      {(message || live.isError) && (
        <p className="noc-notice" role="status">
          {message || "تعذر جلب القراءات الحية؛ المعروض من آخر قراءات محفوظة."}
        </p>
      )}
      <section hidden={!settings} className="noc-panel noc-settings" aria-label="إعداد تصنيف المحطات">
          <NocPresentationStatus />
          <NocEditSettings />
          {enabled && <>
          <NocTransitionSettings />
          <NocMapTransitionSettings />
          <NocMusicSettings open={settings} />
          <section aria-label="إعدادات نص الشريط">
            <h2>عنوان الشريط ونصه</h2>
            <label>
              نموذج بداية الشريط
              <select aria-label="نموذج بداية الشريط" value={tickerHeadingStyle} onChange={(event) => setTickerHeadingStyle(event.target.value === "logo" ? "logo" : "text")}>
                <option value="text">اسم الشركة — خلفية حمراء</option>
                <option value="logo">شعار أكتس — خلفية بيضاء</option>
              </select>
            </label>
            <NocTickerTypography />
            <label>
              عنوان الشريط
              <input
                aria-label="عنوان الشريط"
                key={tickerTitle}
                defaultValue={tickerTitle}
                maxLength={120}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value) setTickerTitle(value);
                  else e.target.value = tickerTitle;
                }}
              />
            </label>
            <label>
              نص الشريط المتحرك
              <textarea
                aria-label="نص الشريط المتحرك"
                key={tickerText}
                defaultValue={tickerText}
                maxLength={10000}
                rows={7}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value) setTickerText(value);
                  else e.target.value = tickerText;
                }}
              />
            </label>
            <button type="button" onClick={() => {
              setTickerTitle(defaultNocPresentation.tickerTitle);
              setTickerText(defaultNocPresentation.tickerText);
            }}>
              استعادة نص شركة أكتس المعتمد
            </button>
            <p>تُحفظ الكتابة عند الانتهاء من الحقل وتظهر لجميع الأجهزة. تبقى تنبيهات المحطات في بطاقاتها.</p>
          </section>
          <label>
            لون خلفية بطاقات المحطات
            <input
              type="color"
              aria-label="لون خلفية بطاقات المحطات"
              value={cardBackground ?? "#d4d6d8"}
              onChange={(e) => setCardBackground(e.target.value)}
            />
          </label>
          <label>
            رمز لون خلفية البطاقات
            <input
              aria-label="رمز لون خلفية البطاقات"
              key={cardBackground}
              defaultValue={cardBackground ?? ""}
              placeholder="#d4d6d8"
              maxLength={7}
              onChange={(e) => {
                if (/^#[0-9a-f]{6}$/i.test(e.target.value)) setCardBackground(e.target.value);
              }}
            />
          </label>
          <button type="button" onClick={() => setCardBackground(null)}>
            إعادة خلفية البطاقات الأصلية
          </button>
          <p>خلفية البطاقة كاملة تحفظ لجميع البطاقات والأجهزة، مستقلة عن الإطار وخلفية التدفق.</p>
          <label>
            لون إطارات بطاقات المحطات
            <input
              type="color"
              aria-label="لون إطارات بطاقات المحطات"
              value={cardBorderColor}
              onChange={(e) => setCardBorderColor(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => setCardBorderColor(defaultNocPresentation.cardBorderColor)}
          >
            إعادة الإطارات إلى الأزرق
          </button>
          <p>لون الإطارات يحفظ لجميع البطاقات والأجهزة.</p>
          <label>
            عدد بطاقات المحطات المعروضة
            <select value={cardCount} onChange={(e) => setCardCount(Number(e.target.value))}>
              {[3, 4, 5, 6].map((count) => (
                <option key={count} value={count}>
                  {count} بطاقات
                </option>
              ))}
            </select>
          </label>
          <p>يحفظ العدد لجميع الأجهزة، وتُبدّل المجموعة كل ١٠ ثوانٍ.</p>
          <h2>
            <Settings size={20} /> تصنيف المدن والمنشآت الحيوية
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <label>
              المحطة
              <select
                aria-label="المحطة"
                value={chosen}
                onChange={(e) => {
                  const s = summary.rows.find((s) => s.id === e.target.value);
                  setChosen(e.target.value);
                  setCity(s?.city ?? "");
                  setVital(s?.vital ?? false);
                  setMessage("");
                }}
              >
                <option value="">اختر محطة</option>
                {summary.rows.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              المدينة
              <input
                aria-label="المدينة"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="اكتب مدينة المحطة"
              />
            </label>
            <label className="noc-check">
              <input type="checkbox" checked={vital} onChange={(e) => setVital(e.target.checked)} />
              منشأة حيوية
            </label>
            <button type="submit" disabled={!chosen || mutation.isPending}>
              {mutation.isPending ? "جارٍ الحفظ..." : "حفظ التصنيف"}
            </button>
          </form>
          <p>لا يُحدد الموقع أو نوع المنشأة من اسمها تلقائياً.</p>
          <NocVisibilitySettings stations={q.data.stations} pw={pw} />
          </>}
      </section>
      <NocShowcase
        summary={summary}
        cardCount={cardCount}
        paused={paused}
        live={live.isSuccess}
        onFocus={setFocused}
      />
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setFocused(null);
        }}
      >
        <DialogContent className="noc-screen noc-focus" dir="rtl" data-motion={motion}>
          <div className="flex min-w-0 items-center gap-2 pe-8">
            <DialogTitle className="min-w-0 break-words">{selected?.name ?? "مخطط المحطة"}</DialogTitle>
            {selected && enabled && <StationNameEditor nocEditor key={selected.id} pw={pw} id={selected.id} name={selected.name} />}
          </div>
          <DialogDescription>
            تدفق الطاقة من آخر قياس · {time(selected?.reading?.ts ?? null)}
          </DialogDescription>
          {selected && (
            <div className={`station-${selected.brand}`}>
              <NocStationFlow station={selected} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
