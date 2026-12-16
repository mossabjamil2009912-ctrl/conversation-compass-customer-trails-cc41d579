import { afterEach, describe, expect, it, vi } from "vitest";
import { animateNocMapLocations, nocMapTransitionFrames } from "@/lib/noc-map-transitions";
import { mergeNocPresentation, nocPresentationPatchSchema } from "@/lib/noc-presentation";
afterEach(() => vi.restoreAllMocks());
describe("map location transition rules", () => {
  it("scales map locations, stagger and radar halos together within ten seconds", () => {
    const animate = vi.fn().mockReturnValue({ cancel: vi.fn() });
    const locations = Array.from({ length: 6 }, () => ({ animate, querySelector: () => ({ animate }) }) as unknown as HTMLElement);
    animateNocMapLocations(locations, "radar", 0, 0.5);
    expect(animate.mock.calls[10]?.[1]).toMatchObject({ duration: 2000, delay: 1100 });
    expect(animate.mock.calls[11]?.[1]).toMatchObject({ duration: 2800, delay: 1100, iterations: 2 });
    expect(animate.mock.calls.every((call) => call[1].delay + call[1].duration * (call[1].iterations ?? 1) < 10000)).toBe(true);
    animate.mockClear();
    animateNocMapLocations(locations, "radar", 0, 2.5);
    expect(animate.mock.calls[10]?.[1]).toMatchObject({ duration: 400, delay: 220 });
    expect(animate.mock.calls[11]?.[1]).toMatchObject({ duration: 560, delay: 220 });
  });
  it("provides five distinct presets and automatic variation without overriding coordinate transforms", () => {
    const presets = ["radar", "drop", "beacon", "zoom", "fade"] as const;
    expect(new Set(presets.map((preset) => JSON.stringify(nocMapTransitionFrames(preset, 0)))).size).toBe(5);
    presets.forEach((preset, page) => {
      expect(nocMapTransitionFrames("cycle", page)).toEqual(nocMapTransitionFrames(preset, 0));
      expect(nocMapTransitionFrames(preset, 0).every((frame) => frame["transform"] === undefined)).toBe(true);
    });
  });
  it("ends all location and radar halo animations before the ten-second rotation", () => {
    const animate = vi.fn().mockReturnValue({ cancel: vi.fn() });
    const locations = Array.from({ length: 6 }, () => ({ animate, querySelector: () => ({ animate }) }) as unknown as HTMLElement);
    expect(animateNocMapLocations(locations, "radar", 0)).toHaveLength(12);
    expect(animate.mock.calls.every((call) => call[1].delay + call[1].duration * (call[1].iterations ?? 1) < 10000)).toBe(true);
  });
  it("skips transitions for no motion or reduced-motion devices", () => {
    const animate = vi.fn();
    const locations = [{ animate } as unknown as HTMLElement];
    expect(animateNocMapLocations(locations, "none", 0)).toEqual([]);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    expect(animateNocMapLocations(locations, "radar", 0)).toEqual([]);
    expect(animate).not.toHaveBeenCalled();
  });
  it("stores map selection separately while retaining existing appearance", () => {
    const saved = { stationTransition: "flip", cityColor: "#ffffff", mapView: { x: 12, y: 34, scale: 1.2 } };
    expect(mergeNocPresentation(saved, { mapTransition: "drop" })).toMatchObject({ ...saved, mapTransition: "drop" });
    expect(nocPresentationPatchSchema.safeParse({ mapTransition: "invalid" }).success).toBe(false);
  });
});