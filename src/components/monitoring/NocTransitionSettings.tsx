import { useEffect, useRef } from "react";
import { animateNocCards, nocTransitionLabels, nocTransitionNames } from "@/lib/noc-transitions";
import { useNocPresentationValue } from "./NocPresentationSync";
import { useNocEditAccess } from "./NocEditAccess";
import { NocTransitionSpeed } from "./NocTransitionSpeed";

export function NocTransitionSettings() {
  const { enabled } = useNocEditAccess();
  const [preset, setPreset] = useNocPresentationValue("stationTransition");
  const [speed] = useNocPresentationValue("stationTransitionSpeed");
  const preview = useRef<HTMLDivElement>(null);
  const animations = useRef<Animation[]>([]);
  const counter = useRef(0);
  useEffect(() => () => animations.current.forEach((animation) => animation.cancel()), []);
  if (!enabled) return null;
  const play = () => {
    animations.current.forEach((animation) => animation.cancel());
    const cards = [...(preview.current?.querySelectorAll<HTMLElement>("[data-preview-card]") ?? [])];
    animations.current = animateNocCards(cards, preset, counter.current++, speed);
  };
  return <section aria-label="حركات انتقال المحطات">
    <h2>حركات انتقال المحطات</h2>
    <label>
      نموذج حركة الانتقال
      <select aria-label="نموذج حركة الانتقال" value={preset}
        onChange={(event) => setPreset(event.target.value as typeof preset)}>
        {nocTransitionNames.map((name) => <option key={name} value={name}>{nocTransitionLabels[name]}</option>)}
      </select>
    </label>
    <NocTransitionSpeed target="stationTransitionSpeed" />
    <div ref={preview} className="noc-transition-preview" aria-label="معاينة حركة البطاقات">
      {[1, 2, 3].map((n) => <div data-preview-card key={n}>محطة {n}<span>ACTES</span></div>)}
    </div>
    <button type="button" onClick={play}>معاينة الحركة</button>
    <p>تُبدّل المحطات كل ١٠ ثوانٍ. يُحفظ النموذج لجميع الأجهزة دون تغيير المقاسات أو القراءات.</p>
  </section>;
}