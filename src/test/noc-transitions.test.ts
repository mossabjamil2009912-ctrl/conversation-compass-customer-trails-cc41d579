import { afterEach, describe, expect, it, vi } from "vitest";
import { animateNocCards, nocTransitionFrames } from "@/lib/noc-transitions";
afterEach(() => vi.restoreAllMocks());
describe("station transition rules", () => {
  it("scales card duration and stagger with the selected speed", () => {
    const animate = vi.fn().mockReturnValue({ cancel: vi.fn() });
    const cards = Array.from({ length: 6 }, () => ({ animate }) as unknown as HTMLElement);
    animateNocCards(cards, "cascade", 0, 0.5);
    expect(animate.mock.calls[5]?.[1]).toMatchObject({ duration: 1700, delay: 1000 });
    animate.mockClear();
    animateNocCards(cards, "cascade", 0, 2.5);
    expect(animate.mock.calls[5]?.[1]).toMatchObject({ duration: 340, delay: 200 });
  });
  it("provides six distinct motions and cycles through all of them", () => {
    const presets = ["cascade", "slide", "rise", "zoom", "flip", "fade"] as const;
    const frames = presets.map((preset) => JSON.stringify(nocTransitionFrames(preset, 0)));
    expect(new Set(frames).size).toBe(6);
    presets.forEach((preset, index) => {
      expect(nocTransitionFrames("cycle", index)).toEqual(nocTransitionFrames(preset, 0));
    });
    expect(nocTransitionFrames("cycle", 6)).toEqual(nocTransitionFrames("cascade", 0));
  });
  it("staggered cards finish their transition well before the next ten-second change", () => {
    const animations = Array.from({ length: 6 }, () => ({ cancel: vi.fn() }));
    const animate = vi.fn().mockImplementation((_frames, options) => animations[Math.round(options.delay / 100)]);
    const cards = Array.from({ length: 6 }, () => ({ animate }) as unknown as HTMLElement);
    expect(animateNocCards(cards, "cascade", 1)).toHaveLength(6);
    expect(animate.mock.calls.map((call) => call[1].delay)).toEqual([0, 100, 200, 300, 400, 500]);
    expect(animate.mock.calls.every((call) => call[1].duration === 850)).toBe(true);
  });
  it("skips all movement for reduced motion and the no-motion preset", () => {
    const animate = vi.fn();
    const cards = [{ animate } as unknown as HTMLElement];
    expect(animateNocCards(cards, "none", 0)).toEqual([]);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    expect(animateNocCards(cards, "flip", 0)).toEqual([]);
    expect(animate).not.toHaveBeenCalled();
  });
});