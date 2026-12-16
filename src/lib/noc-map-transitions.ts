import { boundedNocTransitionSpeed } from "./noc-transitions";
export const nocMapTransitionNames = ["radar", "drop", "beacon", "zoom", "fade", "cycle", "none"] as const;
export type NocMapTransition = (typeof nocMapTransitionNames)[number];
export const nocMapTransitionLabels: Record<NocMapTransition, string> = {
  radar: "نبض راداري", drop: "هبوط مرن للمواقع", beacon: "توهج متتابع",
  zoom: "انبثاق سينمائي", fade: "تلاشي وصعود ناعم",
  cycle: "تنويع تلقائي لحركات المواقع", none: "بدون حركة للمواقع",
};
const sequence = ["radar", "drop", "beacon", "zoom", "fade"] as const;
export function resolveNocMapTransition(preset: NocMapTransition, page: number) {
  return preset === "cycle" ? sequence[Math.abs(page) % sequence.length] ?? "radar" : preset;
}
/** Individual transform properties preserve each city's fixed positioning transform. */
export function nocMapTransitionFrames(preset: NocMapTransition, page: number): Keyframe[] {
  const end = { opacity: 1, translate: "0px 0px", scale: "1" };
  switch (resolveNocMapTransition(preset, page)) {
    case "radar": return [{ opacity: 0, scale: ".7" }, end];
    case "drop": return [{ opacity: 0, translate: "0px -32px" }, { opacity: 1, translate: "0px 5px", offset: .7 }, end];
    case "beacon": return [{ opacity: .2 }, { opacity: 1, offset: .4 }, { opacity: .5, offset: .65 }, end];
    case "zoom": return [{ opacity: 0, scale: ".25" }, { opacity: 1, scale: "1.12", offset: .75 }, end];
    case "fade": return [{ opacity: 0, translate: "0px 12px" }, end];
    case "none": return [];
  }
}
export function animateNocMapLocations(locations: HTMLElement[], preset: NocMapTransition, page: number, speed = 1): Animation[] {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const chosen = resolveNocMapTransition(preset, page);
  const frames = nocMapTransitionFrames(preset, page);
  if (!frames.length) return [];
  return locations.flatMap((location, index) => {
    if (typeof location.animate !== "function") return [];
    const multiplier = boundedNocTransitionSpeed(speed);
    const delay = index * 110 / multiplier;
    const animations = [location.animate(frames, { duration: 1000 / multiplier, delay, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" })];
    const halo = location.querySelector<HTMLElement>(".noc-map-arrival-halo");
    if (halo && typeof halo.animate === "function" && ["radar", "zoom", "beacon"].includes(chosen)) {
      animations.push(halo.animate([
        { opacity: .8, scale: ".5" }, { opacity: 0, scale: chosen === "radar" ? "4" : "2.8" },
      ], { duration: 1400 / multiplier, delay, easing: "ease-out", iterations: chosen === "radar" ? 2 : 1 }));
    }
    return animations;
  });
}