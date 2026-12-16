import { useNocPresentationValue } from "./NocPresentationSync";
import { useNocEditAccess } from "./NocEditAccess";

export function NocTransitionSpeed({ target }: { target: "stationTransitionSpeed" | "mapTransitionSpeed" }) {
  const { enabled } = useNocEditAccess();
  const [speed, setSpeed] = useNocPresentationValue(target);
  if (!enabled) return null;
  const label = target === "stationTransitionSpeed" ? "سرعة انتقال البطاقات" : "سرعة انتقال مواقع الخريطة";
  return <div>
    <label>{label} — {speed.toFixed(1)}×
      <input type="range" aria-label={label} min={0.5} max={2.5} step={0.1} value={speed}
        onChange={(event) => setSpeed(Number(event.target.value))} />
    </label>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      <button type="button" onClick={() => setSpeed((old) => Math.max(0.5, Number((old - 0.1).toFixed(1))))} disabled={speed <= 0.5}>أبطأ</button>
      <button type="button" onClick={() => setSpeed(1)}>السرعة الأصلية</button>
      <button type="button" onClick={() => setSpeed((old) => Math.min(2.5, Number((old + 0.1).toFixed(1))))} disabled={speed >= 2.5}>أسرع</button>
    </div>
    <p>تغيّر سرعة الحركة فقط، ويبقى تبديل المحطات كل ١٠ ثوانٍ.</p>
  </div>;
}