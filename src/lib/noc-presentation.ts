import { z } from "zod";
import { approvedNocTickerText } from "./noc-ticker";
import { nocTransitionNames } from "./noc-transitions";
import { nocMapTransitionNames } from "./noc-map-transitions";
const coordinate = z.number().finite().min(-20000).max(20000);
export const nocViewSchema = z
  .object({
    x: coordinate,
    y: coordinate,
    scale: z.number().min(0.1).max(4),
    width: z.number().min(0.25).max(3),
    height: z.number().min(0.25).max(3),
  })
  .strict();
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const nocTickerFonts = {
  original: { label: "الخط الأصلي", family: '"IBM Plex Sans Arabic", sans-serif' },
  sans: { label: "Arial — بسيط", family: "Arial, sans-serif" },
  tahoma: { label: "Tahoma — واضح", family: "Tahoma, Arial, sans-serif" },
  serif: { label: "تقليدي", family: '"Times New Roman", serif' },
} as const;
export const nocPresentationSchema = z
  .object({
    cardCount: z.number().int().min(3).max(6),
    stationTransition: z.enum(nocTransitionNames),
    mapTransition: z.enum(nocMapTransitionNames),
    stationTransitionSpeed: z.number().finite().min(0.5).max(2.5),
    mapTransitionSpeed: z.number().finite().min(0.5).max(2.5),
    tickerTitle: z.string().trim().min(1).max(120),
    tickerHeadingStyle: z.enum(["text", "logo"]),
    tickerText: z.string().trim().min(1).max(10000),
    tickerSpeed: z.number().min(0.25).max(2),
    tickerFont: z.enum(["original", "sans", "tahoma", "serif"]),
    tickerFontSize: z.number().int().min(12).max(36),
    tickerBold: z.boolean(),
    brandView: nocViewSchema,
    sloganView: nocViewSchema,
    toolbarView: nocViewSchema,
    cardView: nocViewSchema,
    flowView: nocViewSchema,
    liveView: nocViewSchema,
    clockView: nocViewSchema,
    pvView: nocViewSchema,
    dailyView: nocViewSchema,
    alertView: nocViewSchema,
    mapView: z
      .object({ x: coordinate, y: coordinate, scale: z.number().min(0.75).max(3) })
      .strict(),
    flowBackground: color.nullable(),
    cardBorderColor: color,
    cardBackground: color.nullable(),
    hideFlowFrames: z.boolean(),
    musicPreset: z.enum(["tech", "epic", "synthwave"]),
    musicVolume: z.number().min(0).max(1),
    cityColor: color,
    customColor: color,
    palette: z.enum([
      "original",
      "custom",
      "solar",
      "actes",
      "navy",
      "sand",
      "silver",
      "sky",
      "mint",
      "pearl",
    ]),
    pointColor: z.enum(["yellow", "blue", "red", "white"]),
  })
  .strict();
export const nocPresentationPatchSchema = nocPresentationSchema
  .partial()
  .transform((value): Partial<z.infer<typeof nocPresentationSchema>> =>
    Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)),
  );
export type NocPresentation = z.infer<typeof nocPresentationSchema>;
export type NocPresentationPatch = Partial<NocPresentation>;
const view = { x: 0, y: 0, scale: 1, width: 1, height: 1 };
export const defaultNocPresentation: NocPresentation = {
  cardCount: 4,
  stationTransition: "cascade",
  mapTransition: "radar",
  stationTransitionSpeed: 1,
  mapTransitionSpeed: 1,
  tickerTitle: "شركة أكتس",
  tickerHeadingStyle: "text",
  tickerText: approvedNocTickerText,
  tickerSpeed: 0.5,
  tickerFont: "original",
  tickerFontSize: 16,
  tickerBold: false,
  brandView: view,
  sloganView: view,
  toolbarView: view,
  cardView: view,
  flowView: view,
  liveView: view,
  clockView: view,
  pvView: view,
  dailyView: view,
  alertView: view,
  mapView: { x: 0, y: 0, scale: 1 },
  flowBackground: null,
  cardBorderColor: "#0859a8",
  cardBackground: null,
  hideFlowFrames: false,
  musicPreset: "tech",
  musicVolume: 0.35,
  cityColor: "#ffffff",
  customColor: "#ef233c",
  palette: "original",
  pointColor: "red",
};
export function nocTickerDuration(text: string, speed: number): number {
  return Math.max(30, text.length / 6) / Math.max(0.25, Math.min(2, speed));
}
export function mergeNocPresentation(
  saved: unknown,
  pending: NocPresentationPatch = {},
): NocPresentation {
  return nocPresentationSchema.parse({
    ...defaultNocPresentation,
    ...nocPresentationPatchSchema.parse(saved),
    ...nocPresentationPatchSchema.parse(pending),
  });
}
export function remainingNocChanges(
  pending: NocPresentationPatch,
  sent: NocPresentationPatch,
): NocPresentationPatch {
  return Object.fromEntries(
    Object.entries(pending).filter(
      ([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(sent[key as keyof NocPresentation]),
    ),
  ) as NocPresentationPatch;
}
