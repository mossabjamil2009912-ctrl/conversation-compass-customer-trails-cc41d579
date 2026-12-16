import { useEffect, useState, type ReactNode } from "react";
import { Maximize, Minimize } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Station screen wrapper: fixed-size content with a desktop full-screen control only. */
export function StationDisplay({ children }: { children: ReactNode }) {
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggleFull = async () => {
    setError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError("تعذر ملء الشاشة في هذا المتصفح؛ يمكنك استخدام F11.");
    }
  };
  return (
    <div className="station-display">
      <div className="station-display-content" data-testid="station-display-content">
        {children}
      </div>
      <div className="station-display-controls fixed bottom-4 left-4 z-[60] hidden items-center gap-2 lg:flex">
        <Button
          variant="outline"
          size="icon"
          aria-label={full ? "الخروج من ملء الشاشة" : "ملء الشاشة"}
          onClick={() => void toggleFull()}
          className="bg-card shadow-lg"
        >
          {full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
        </Button>
        {error && (
          <p role="status" dir="rtl" className="max-w-52 rounded-md bg-card p-2 text-xs shadow">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
