import { useEffect, useRef } from "react";
import { animateNocMapLocations, nocMapTransitionLabels, nocMapTransitionNames } from "@/lib/noc-map-transitions";
import { useNocPresentationValue } from "./NocPresentationSync";
import { useNocEditAccess } from "./NocEditAccess";
import { NocTransitionSpeed } from "./NocTransitionSpeed";

export function NocMapTransitionSettings() {
  const { enabled } = useNocEditAccess();
  const [preset, setPreset] = useNocPresentationValue("mapTransition");
  const [speed] = useNocPresentationValue("mapTransitionSpeed");
  const preview = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const counter = useRef(0);
  useEffect(() => () => animations.current.forEach((animation) => animation.cancel()), []);
  if (!enabled) return null;
  const play = () => {
    animations.current.forEach((animation) => animation.cancel());
    animations.current = animateNocMapLocations([...(preview.current?.querySelectorAll<HTMLElement>("[data-preview-location]") ?? [])], preset, counter.current++, speed);
  };
  return <section aria-label="حركات مواقع الخريطة">
    <h2>حركات مواقع الخريطة</h2>
    <label>نموذج انتقال مواقع الخريطة
      <select aria-label="نموذج انتقال مواقع الخريطة" value={preset} onChange={(event) => setPreset(event.target.value as typeof preset)}>
        {nocMapTransitionNames.map((name) => <option key={name} value={name}>{nocMapTransitionLabels[name]}</option>)}
      </select>
    </label>
    <NocTransitionSpeed target="mapTransitionSpeed" />
    <div ref={preview} className="noc-map-transition-preview" aria-label="معاينة مواقع الخريطة">
      {["صنعاء", "عدن", "الحديدة"].map((name) => <span data-preview-location key={name}><i /><span className="noc-map-arrival-halo" /><b>{name}</b></span>)}
    </div>
    <button type="button" onClick={play}>معاينة حركة الخريطة</button>
    <p>تظهر الحركة مع تبديل المحطات كل ١٠ ثوانٍ دون تغيير مواقع المدن أو ألوانها. الاختيار مشترك لجميع الأجهزة.</p>
  </section>;
}