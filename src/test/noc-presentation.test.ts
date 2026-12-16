import { describe, expect, it } from "vitest";
import {
  defaultNocPresentation,
  mergeNocPresentation,
  nocPresentationPatchSchema,
  remainingNocChanges,
  nocTickerDuration,
} from "@/lib/noc-presentation";
import { nocTickerPoints } from "@/lib/noc-ticker";
describe("shared wallboard appearance", () => {
  it("keeps the red title by default and saves either heading model without changing ticker content", () => {
    expect(mergeNocPresentation({}).tickerHeadingStyle).toBe("text");
    for (const tickerHeadingStyle of ["logo", "text"] as const) {
      const saved = mergeNocPresentation({ tickerTitle: "شركة أكتس", tickerText: "النص المعتمد", tickerSpeed: 0.25, cardBorderColor: "#aa33cc" }, { tickerHeadingStyle });
      expect(mergeNocPresentation(saved)).toMatchObject({ tickerHeadingStyle, tickerTitle: "شركة أكتس", tickerText: "النص المعتمد", tickerSpeed: 0.25, cardBorderColor: "#aa33cc" });
    }
    expect(nocPresentationPatchSchema.safeParse({ tickerHeadingStyle: "unknown" }).success).toBe(false);
  });
  it("persists bounded independent transition speeds without resetting appearance", () => {
    expect(mergeNocPresentation({})).toMatchObject({ stationTransitionSpeed: 1, mapTransitionSpeed: 1 });
    const saved = mergeNocPresentation({ cardBorderColor: "#aa33cc", stationTransition: "flip", mapTransition: "drop" }, { stationTransitionSpeed: 0.5, mapTransitionSpeed: 2.5 });
    expect(mergeNocPresentation(saved)).toMatchObject({ cardBorderColor: "#aa33cc", stationTransition: "flip", mapTransition: "drop", stationTransitionSpeed: 0.5, mapTransitionSpeed: 2.5 });
    for (const key of ["stationTransitionSpeed", "mapTransitionSpeed"]) {
      expect(nocPresentationPatchSchema.safeParse({ [key]: 0.4 }).success).toBe(false);
      expect(nocPresentationPatchSchema.safeParse({ [key]: 2.6 }).success).toBe(false);
    }
  });
  it("saves transition selection independently from existing appearance", () => {
    expect(mergeNocPresentation({}).stationTransition).toBe("cascade");
    for (const stationTransition of ["cascade", "slide", "rise", "zoom", "flip", "fade", "cycle", "none"] as const) {
      const saved = mergeNocPresentation({ cardBorderColor: "#aa33cc", tickerSpeed: 0.25 }, { stationTransition });
      expect(mergeNocPresentation(saved).stationTransition).toBe(stationTransition);
      expect(saved.cardBorderColor).toBe("#aa33cc");
      expect(saved.tickerSpeed).toBe(0.25);
    }
    expect(nocPresentationPatchSchema.safeParse({ stationTransition: "unknown" }).success).toBe(false);
  });
  it("shares ticker font, size and bold independently from copy and speed", () => {
    const saved = mergeNocPresentation({ tickerSpeed: 0.25 }, {
      tickerFont: "serif", tickerFontSize: 28, tickerBold: true,
    });
    const restored = mergeNocPresentation(saved);
    expect(restored.tickerFont).toBe("serif");
    expect(restored.tickerFontSize).toBe(28);
    expect(restored.tickerBold).toBe(true);
    expect(restored.tickerSpeed).toBe(0.25);
    expect(restored.tickerText).toBe(defaultNocPresentation.tickerText);
    expect(nocPresentationPatchSchema.safeParse({ tickerFont: "unknown" }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerFontSize: 11 }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerFontSize: 37 }).success).toBe(false);
  });
  it("defaults to slow ticker motion and persists speed without changing copy", () => {
    expect(mergeNocPresentation({}).tickerSpeed).toBe(0.5);
    const saved = mergeNocPresentation({ tickerTitle: "شركة أكتس" }, { tickerSpeed: 0.25 });
    expect(mergeNocPresentation(saved).tickerSpeed).toBe(0.25);
    expect(saved.tickerTitle).toBe("شركة أكتس");
    expect(nocTickerDuration("x".repeat(600), 0.5)).toBe(200);
    expect(nocTickerDuration("x".repeat(600), 0.25)).toBe(400);
    expect(nocTickerDuration("x".repeat(600), 1)).toBe(100);
    expect(nocPresentationPatchSchema.safeParse({ tickerSpeed: 0 }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerSpeed: 2.25 }).success).toBe(false);
  });
  it("shares the company ticker title and full editable text without resetting appearance", () => {
    const original = mergeNocPresentation({});
    expect(original.tickerTitle).toBe("شركة أكتس");
    expect(original.tickerText).toContain("الوكيل الرسمي والشريك الاستراتيجي المعتمد");
    expect(original.tickerText).toContain("وكالات معتمدة لـ Pylontech و HiTHIUM");
    const changed = mergeNocPresentation({ cardBorderColor: "#aa33cc" }, {
      tickerTitle: "أكتس للطاقة", tickerText: "نص الشركة الجديد",
    });
    expect(mergeNocPresentation(changed).tickerTitle).toBe("أكتس للطاقة");
    expect(mergeNocPresentation(changed).tickerText).toBe("نص الشركة الجديد");
    expect(changed.cardBorderColor).toBe("#aa33cc");
  });
  it("bounds shared ticker text and rejects empty titles and copy", () => {
    expect(nocPresentationPatchSchema.safeParse({ tickerTitle: " " }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerText: "" }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerText: "x".repeat(10001) }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ tickerTitle: "x".repeat(121) }).success).toBe(false);
  });
  it("shares any card background independently and resets to the original background", () => {
    expect(mergeNocPresentation({}).cardBackground).toBeNull();
    const saved = mergeNocPresentation(
      { cardBorderColor: "#0859a8", flowBackground: "#16485c" },
      { cardBackground: "#aabbcc" },
    );
    expect(mergeNocPresentation(saved).cardBackground).toBe("#aabbcc");
    const reset = mergeNocPresentation(saved, { cardBackground: null });
    expect(reset.cardBackground).toBeNull();
    expect(reset.cardBorderColor).toBe("#0859a8");
    expect(reset.flowBackground).toBe("#16485c");
    expect(nocPresentationPatchSchema.safeParse({ cardBackground: "invalid" }).success).toBe(false);
  });
  it("defaults card borders to blue and preserves a shared custom color", () => {
    expect(mergeNocPresentation({}).cardBorderColor).toBe("#0859a8");
    const saved = mergeNocPresentation(
      { flowBackground: "#16485c", musicPreset: "epic" },
      { cardBorderColor: "#aa33cc" },
    );
    expect(mergeNocPresentation(saved).cardBorderColor).toBe("#aa33cc");
    expect(saved.flowBackground).toBe("#16485c");
    expect(saved.musicPreset).toBe("epic");
    expect(nocPresentationPatchSchema.safeParse({ cardBorderColor: "invalid" }).success).toBe(false);
  });
  it("persists all music presets and bounded volume without resetting appearance", () => {
    for (const musicPreset of ["tech", "epic", "synthwave"] as const) {
      const saved = mergeNocPresentation({ cityColor: "#cc33aa" }, { musicPreset, musicVolume: 0.65 });
      expect(saved.musicPreset).toBe(musicPreset);
      expect(saved.musicVolume).toBe(0.65);
      expect(saved.cityColor).toBe("#cc33aa");
    }
    expect(nocPresentationPatchSchema.safeParse({ musicVolume: 1.1 }).success).toBe(false);
    expect(nocPresentationPatchSchema.safeParse({ musicPreset: "unknown" }).success).toBe(false);
  });
  it("merges separate device edits without removing saved fields", () => {
    const merged = mergeNocPresentation(
      { cityColor: "#cc33aa", flowBackground: "#16485c" },
      { hideFlowFrames: true },
    );
    expect(merged.cityColor).toBe("#cc33aa");
    expect(merged.flowBackground).toBe("#16485c");
    expect(merged.hideFlowFrames).toBe(true);
    expect(merged.cardView).toEqual(defaultNocPresentation.cardView);
  });
  it("keeps newer changes made during an in-flight save", () => {
    expect(
      remainingNocChanges(
        { cityColor: "#111111", hideFlowFrames: true },
        { cityColor: "#222222", hideFlowFrames: true },
      ),
    ).toEqual({ cityColor: "#111111" });
  });
  it("accepts only cosmetic settings, never private data or excessive geometry", () => {
    expect(nocPresentationPatchSchema.safeParse({ pw: "not-a-setting" }).success).toBe(false);
    expect(
      nocPresentationPatchSchema.safeParse({
        cardView: { x: 0, y: 0, scale: 90, width: 1, height: 1 },
      }).success,
    ).toBe(false);
    expect(
      nocPresentationPatchSchema.parse({ flowBackground: null, cityColor: undefined }),
    ).toEqual({ flowBackground: null });
  });
});

describe("wallboard ticker points", () => {
  it("splits the approved copy into separate points and names the storage agencies", () => {
    const points = nocTickerPoints(defaultNocPresentation.tickerText);
    expect(points).toHaveLength(10);
    expect(points.every((point) => point.trim().length > 0)).toBe(true);
    expect(points.some((point) => point.includes("وكالات معتمدة لـ Pylontech و HiTHIUM"))).toBe(true);
    expect(points.some((point) => point.includes("نبذة عن الشركة"))).toBe(false);
  });

  it("states the digital engineering applications and the sectors they serve", () => {
    const points = nocTickerPoints(defaultNocPresentation.tickerText);
    const digital = points.find((point) => point.includes("تمتاز شركة أكتس بتطبيقات وحلول رقمية"));
    if (!digital) throw new Error("missing digital applications point");
    expect(digital).toContain("للمنظومة الأنسب لاحتياجك الفعلي");
    expect(digital).toContain("مخططات هندسية (SLD)");
    expect(digital).toContain("دراسات الجدوى الاقتصادية وتحليل الأداء السنوي");
    expect(digital).toContain("السكنية، التجارية، الصناعية، الزراعية، والمنشآت الصحية");
    expect(points.some((point) => point.includes("المراقبة السحابية والدعم الفني الذكي"))).toBe(true);
  });
});
