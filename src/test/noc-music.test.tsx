import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NocMusicSettings } from "@/components/monitoring/NocMusicSettings";

let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("wallboard music", () => {
  it("starts only on request and switches between all three music models", async () => {
    render(<NocMusicSettings open />);
    const player = screen.getByTestId("noc-music-player");
    expect(play).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل النغمة" })));
    expect(play).toHaveBeenCalled();
    for (const [label, file] of [["سينمائي ملحمي", "noc-epic-energy.mp3"], ["حماسي سريع", "noc-synthwave.mp3"], ["إلكتروني تقني", "noc-tech-pulse.mp3"]]) {
      await act(async () => fireEvent.click(screen.getByRole("button", { name: label! })));
      expect(player.getAttribute("src")).toContain(file);
      expect(screen.getByRole("button", { name: label! })).toHaveAttribute("aria-pressed", "true");
    }
    fireEvent.change(screen.getByRole("slider", { name: "مستوى صوت النغمة" }), { target: { value: "65" } });
    expect((player as HTMLAudioElement).volume).toBe(0.65);
    fireEvent.click(screen.getByRole("button", { name: "كتم النغمة" }));
    expect(pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "تشغيل النغمة" })).toBeInTheDocument();
  });
  it("keeps playback running when settings close and pauses on leaving", async () => {
    const view = render(<NocMusicSettings open />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل النغمة" })));
    pause.mockClear();
    view.rerender(<NocMusicSettings open={false} />);
    expect(pause).not.toHaveBeenCalled();
    view.unmount();
    expect(pause).toHaveBeenCalled();
  });
  it("reports blocked playback instead of claiming music is playing", async () => {
    play.mockRejectedValue(new Error("blocked"));
    render(<NocMusicSettings open />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "تشغيل النغمة" })));
    expect(screen.getByRole("alert")).toHaveTextContent("تعذر تشغيل النغمة");
    expect(screen.getByRole("button", { name: "تشغيل النغمة" })).toBeInTheDocument();
  });
});