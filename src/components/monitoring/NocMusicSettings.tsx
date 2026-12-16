import { useEffect, useRef, useState } from "react";
import { Music2, Play, VolumeX } from "lucide-react";
import { useNocPresentationValue } from "./NocPresentationSync";
import tech from "@/assets/noc-tech-pulse.mp3.asset.json";
import epic from "@/assets/noc-epic-energy.mp3.asset.json";
import synthwave from "@/assets/noc-synthwave.mp3.asset.json";

const tracks = {
  tech: { label: "إلكتروني تقني", url: tech.url },
  epic: { label: "سينمائي ملحمي", url: epic.url },
  synthwave: { label: "حماسي سريع", url: synthwave.url },
};

/** Selection and volume are shared; playback requires this device's consent. */
export function NocMusicSettings({ open }: { open: boolean }) {
  const [preset, setPreset] = useNocPresentationValue("musicPreset");
  const [volume, setVolume] = useNocPresentationValue("musicVolume");
  const audio = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  const track = tracks[preset];

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    let cancelled = false;
    if (enabled) {
      void player.play().catch(() => {
        if (cancelled) return;
        setEnabled(false);
        setError("تعذر تشغيل النغمة؛ اضغط تشغيل للمحاولة مجددًا.");
      });
    } else player.pause();
    return () => {
      cancelled = true;
      player.pause();
    };
  }, [preset, enabled]);

  const toggle = async () => {
    setError("");
    if (enabled) {
      audio.current?.pause();
      setEnabled(false);
      return;
    }
    try {
      await audio.current?.play();
      setEnabled(true);
    } catch {
      setError("تعذر تشغيل النغمة؛ اضغط تشغيل للمحاولة مجددًا.");
    }
  };

  return (
    <>
      <audio
        ref={audio}
        src={track.url}
        loop
        preload="none"
        data-testid="noc-music-player"
        onError={() => {
          setEnabled(false);
          setError("تعذر تحميل النغمة؛ تحقق من الاتصال ثم أعد المحاولة.");
        }}
      />
      {open && (
        <section className="noc-music-settings" aria-label="إعدادات النغمات">
          <h2><Music2 size={20} /> نغمات شاشة المحطات</h2>
          <div className="noc-music-options">
            {(Object.keys(tracks) as (keyof typeof tracks)[]).map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={preset === key}
                onClick={() => { setError(""); setPreset(key); }}
              >
                <Music2 size={16} /> {tracks[key].label}
              </button>
            ))}
          </div>
          <div className="noc-music-controls">
            <button type="button" onClick={() => void toggle()}>
              {enabled ? <VolumeX size={18} /> : <Play size={18} />}
              {enabled ? "كتم النغمة" : "تشغيل النغمة"}
            </button>
            <label>
              مستوى صوت النغمة — {Math.round(volume * 100)}٪
              <input
                aria-label="مستوى صوت النغمة"
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(volume * 100)}
                onChange={(event) => setVolume(Number(event.target.value) / 100)}
              />
            </label>
          </div>
          <p>اختيار النغمة ومستوى الصوت محفوظان لجميع الأجهزة. اضغط تشغيل على كل جهاز لسماعها؛ صوت التنبيهات مستقل.</p>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
    </>
  );
}