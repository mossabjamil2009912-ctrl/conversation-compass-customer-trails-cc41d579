import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
  type CSSProperties,
} from "react";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import { useNocPresentationValue } from "./NocPresentationSync";

import { useNocEditAccess } from "./NocEditAccess";
type View = { x: number; y: number; scale: number };
const initial: View = { x: 0, y: 0, scale: 1 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Transform image and labels together, independently from the wallboard's viewport zoom. */
export function NocMapViewport({ children }: { children: ReactNode }) {
  const { enabled } = useNocEditAccess();
  const viewport = useRef<HTMLDivElement | null>(null);
  const [customColor, setCustomColor] = useNocPresentationValue("customColor");
  const [view, setView] = useNocPresentationValue("mapView");
  const [palette, setPalette] = useNocPresentationValue("palette");
  const [pointColor, setPointColor] = useNocPresentationValue("pointColor");
  const [dragging, setDragging] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdStart = useRef({ x: 0, y: 0 });
  const cancelHold = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => () => cancelHold(), []);
  useEffect(() => {
    if (!enabled) return;
    const el = viewport.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const ratio = rect.width ? el.offsetWidth / rect.width : 1;
      const px = (event.clientX - rect.left) * ratio - el.offsetWidth / 2,
        py = (event.clientY - rect.top) * ratio - el.offsetHeight / 2;
      const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      setView((v) => {
        const scale = clamp(v.scale * Math.exp(-dy * 0.0015), 0.75, 3),
          k = scale / v.scale;
        return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [setView, enabled]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => { if (!enabled) { cancelHold(); pointers.current.clear(); setToolsOpen(false); setDragging(false); } }, [enabled]);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    if (Math.hypot(event.clientX - holdStart.current.x, event.clientY - holdStart.current.y) > 8)
      cancelHold();
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const width = event.currentTarget.offsetWidth;
    const height = event.currentTarget.offsetHeight;
    const ratio = rect.width ? width / rect.width : 1;
    const points = [...pointers.current.values()];
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);
    setView((v) => {
      const oldDistance = other ? Math.hypot(previous.x - other.x, previous.y - other.y) : 0;
      const newDistance = other ? Math.hypot(next.x - other.x, next.y - other.y) : 0;
      const scale =
        oldDistance > 0 ? clamp((v.scale * newDistance) / oldDistance, 0.75, 3) : v.scale;
      const k = scale / v.scale,
        px = ((previous.x + (other?.x ?? previous.x)) / 2 - rect.left) * ratio - width / 2,
        py = ((previous.y + (other?.y ?? previous.y)) / 2 - rect.top) * ratio - height / 2;
      return {
        x: px - (px - v.x) * k + ((next.x - previous.x) * ratio) / points.length,
        y: py - (py - v.y) * k + ((next.y - previous.y) * ratio) / points.length,
        scale,
      };
    });
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    cancelHold();
    pointers.current.delete(event.pointerId);
    setDragging(pointers.current.size > 0);
  };
  const zoom = (step: number) =>
    setView((v) => ({ ...v, scale: clamp(Number((v.scale + step).toFixed(2)), 0.75, 3) }));
  return (
    <div
      className="noc-show-map"
      aria-label="خريطة المدن"
      data-map-palette={palette}
      data-point-color={pointColor}
      style={{ "--noc-map-color": customColor } as CSSProperties}
    >
      <svg width="0" height="0" aria-hidden="true" className="noc-palette-filter">
        <defs>
          <filter id="noc-terrain-tint" colorInterpolationFilters="sRGB">
            <feFlood floodColor={customColor} result="tint" />
            <feComposite in="tint" in2="SourceGraphic" operator="in" result="colored" />
            <feBlend in="SourceGraphic" in2="colored" mode="luminosity" />
          </filter>
        </defs>
      </svg>
      <div
        ref={viewport}
        className={`noc-map-viewport${dragging ? " is-dragging" : ""}`}
        role="region"
        aria-label="تحريك خريطة اليمن"
        tabIndex={0}
        onPointerDown={(event) => {
          if (!enabled) return;
          if ((event.target as HTMLElement).closest("[data-noc-city]")) return;
          if (event.pointerType === "mouse" && event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          cancelHold();
          if (pointers.current.size === 1) {
            holdStart.current = { x: event.clientX, y: event.clientY };
            hold.current = setTimeout(() => {
              hold.current = null;
              setToolsOpen(true);
            }, 600);
          }
          setDragging(true);
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!enabled) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setToolsOpen(true);
          } else if (event.key === "Escape") {
            setToolsOpen(false);
          }
          const deltas: Record<string, number[]> = {
            ArrowLeft: [-20, 0],
            ArrowRight: [20, 0],
            ArrowUp: [0, -20],
            ArrowDown: [0, 20],
          };
          const delta = deltas[event.key];
          if (delta) {
            event.preventDefault();
            setView((v) => ({
              ...v,
              x: v.x + (delta[0] ?? 0),
              y: v.y + (delta[1] ?? 0),
            }));
          } else if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            zoom(0.25);
          } else if (event.key === "-") {
            event.preventDefault();
            zoom(-0.25);
          } else if (event.key === "Home") {
            event.preventDefault();
            setView(initial);
          }
        }}
      >
        <div
          className="noc-map-layer"
          data-testid="noc-map-layer"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          {children}
        </div>
      </div>
      {enabled && toolsOpen && (
        <div className="noc-map-controls" role="group" aria-label="أدوات الخريطة">
          <button
            type="button"
            aria-label="تكبير الخريطة"
            disabled={view.scale >= 3}
            onClick={() => zoom(0.25)}
          >
            <Plus size={18} />
          </button>
          <output aria-label="نسبة تكبير الخريطة" dir="ltr">
            {Math.round(view.scale * 100)}%
          </output>
          <button
            type="button"
            aria-label="تصغير الخريطة"
            disabled={view.scale <= 0.75}
            onClick={() => zoom(-0.25)}
          >
            <Minus size={18} />
          </button>
          <button type="button" aria-label="إعادة ضبط الخريطة" onClick={() => setView(initial)}>
            <RotateCcw size={18} />
          </button>
          <button
            type="button"
            aria-label="إخفاء أدوات الخريطة"
            onClick={() => setToolsOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {enabled && toolsOpen && (
        <div className="noc-map-palette">
          <label>
            <span>نماذج لون الخريطة</span>
            <select
              value={palette}
              onChange={(event) => setPalette(event.target.value as typeof palette)}
            >
              <option value="custom">أي لون مخصص</option>
              <option value="original">اللون الحالي</option>
              <option value="solar">١ — ذهبي شمسي</option>
              <option value="actes">٢ — رمادي أكتس</option>
              <option value="navy">٣ — أزرق الألواح</option>
              <option value="sand">٤ — رملي دافئ</option>
              <option value="silver">٥ — فضي مضيء</option>
              <option value="sky">٦ — سماوي فاتح</option>
              <option value="mint">٧ — نعناعي فاتح</option>
              <option value="pearl">٨ — لؤلؤي دافئ</option>
            </select>
          </label>
          <label>
            أي لون للخريطة
            <input
              type="color"
              aria-label="أي لون للخريطة"
              value={customColor}
              onChange={(e) => {
                setCustomColor(e.target.value);
                setPalette("custom");
              }}
            />
          </label>
          <label>
            رمز لون الخريطة
            <input
              aria-label="رمز لون الخريطة"
              key={customColor}
              defaultValue={customColor}
              onChange={(e) => {
                if (/^#[0-9a-f]{6}$/i.test(e.target.value)) {
                  setCustomColor(e.target.value);
                  setPalette("custom");
                }
              }}
            />
          </label>
          <div className="noc-map-point-colors" role="group" aria-label="لون نقاط المحطات">
            <span>لون نقاط المحطات</span>
            <div>
              {[
                { value: "yellow" as const, name: "أصفر" },
                { value: "blue" as const, name: "أزرق" },
                { value: "red" as const, name: "أحمر" },
                { value: "white" as const, name: "أبيض" },
              ].map(({ value, name }) => (
                <button
                  key={value}
                  type="button"
                  data-point-color={value}
                  aria-label={`نقاط ${name}`}
                  aria-pressed={pointColor === value}
                  onClick={() => setPointColor(value)}
                >
                  <i aria-hidden="true" />
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
