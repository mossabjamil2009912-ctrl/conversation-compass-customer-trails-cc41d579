export const nocTransitionNames = ["cascade", "slide", "rise", "zoom", "flip", "fade", "cycle", "none"] as const;
export type NocTransition = (typeof nocTransitionNames)[number];
export const nocTransitionLabels: Record<NocTransition, string> = {
  cascade: "موجة متتابعة", slide: "انزلاق بانورامي", rise: "صعود ناعم",
  zoom: "تكبير سينمائي", flip: "دوران ثلاثي الأبعاد", fade: "تلاشي أنيق",
  cycle: "تنويع تلقائي بين الحركات", none: "بدون حركة",
};
const sequence = ["cascade", "slide", "rise", "zoom", "flip", "fade"] as const;
/** Animate only presentation, never duplicate or synthesize station measurements. */
export function nocTransitionFrames(preset: NocTransition, page: number): Keyframe[] {
  const chosen = preset === "cycle" ? sequence[Math.abs(page) % sequence.length] ?? "cascade" : preset;
  const end = { opacity: 1, transform: "none" };
  switch (chosen) {
    case "cascade": return [{ opacity: 0, transform: "translateY(36px) scale(.94)" }, end];
    case "slide": return [{ opacity: 0, transform: "translateX(70px)" }, end];
    case "rise": return [{ opacity: 0, transform: "translateY(64px)" }, end];
    case "zoom": return [{ opacity: 0, transform: "scale(.82)" }, end];
    case "flip": return [{ opacity: 0, transform: "perspective(1000px) rotateY(-65deg) scale(.96)" }, end];
    case "fade": return [{ opacity: 0 }, { opacity: 1 }];
    case "none": return [];
  }
}
export function boundedNocTransitionSpeed(speed: number): number {
  return Number.isFinite(speed) ? Math.max(0.5, Math.min(2.5, speed)) : 1;
}
export function animateNocCards(cards: HTMLElement[], preset: NocTransition, page: number, speed = 1): Animation[] {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const frames = nocTransitionFrames(preset, page);
  if (!frames.length) return [];
  return cards.flatMap((card, index) => {
    if (typeof card.animate !== "function") return [];
    return [card.animate(frames, {
      duration: 850 / boundedNocTransitionSpeed(speed),
      delay: preset === "cascade" || preset === "cycle" ? index * 100 / boundedNocTransitionSpeed(speed) : 0,
      easing: "cubic-bezier(.22,1,.36,1)",
      fill: "backwards",
    })];
  });
}