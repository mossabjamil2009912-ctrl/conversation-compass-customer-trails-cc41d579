import {
  cloneElement,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type RefAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useNocPresentationValue } from "./NocPresentationSync";
import { useNocEditAccess } from "./NocEditAccess";
const sharedKeys = {
  "شعار أكتس": "brandView",
  "عبارة الطاقة النظيفة": "sloganView",
  "أزرار الشاشة": "toolbarView",
  Live: "liveView",
  الوقت: "clockView",
  "القدرة الإنتاجية اللحظية": "pvView",
  "إنتاج الطاقة اليوم": "dailyView",
  "شريط التنبيهات": "alertView",
} as const;

export const initialNocView = { x: 0, y: 0, scale: 1, width: 1, height: 1 };
export type NocView = typeof initialNocView;
const initial = initialNocView;
const edgeNames: Record<string, string> = {
  n: "من الأعلى",
  s: "من الأسفل",
  e: "من اليمين",
  w: "من اليسار",
  ne: "من أعلى اليمين",
  nw: "من أعلى اليسار",
  se: "من أسفل اليمين",
  sw: "من أسفل اليسار",
};

/** Keep the original grid element, transforming its centrally shared presentation without changing the grid. */
export function NocEditable({
  name,
  children,
  onEditingChange,
  sharedView,
  onViewChange,
  stretch = false,
  tools,
}: {
  name: string;
  children: ReactElement<
    HTMLAttributes<HTMLElement> &
      RefAttributes<HTMLElement> & { "data-noc-editable"?: string; "data-testid"?: string }
  >;
  onEditingChange?: (open: boolean) => void;
  sharedView?: NocView;
  onViewChange?: (view: NocView) => void;
  stretch?: boolean;
  tools?: ReactNode;
}) {
  const { enabled } = useNocEditAccess();
  const [open, setOpen] = useState(false);
  const [localView, setLocalView] = useState(initial);
  const field = sharedKeys[name as keyof typeof sharedKeys];
  const [syncedView, setSyncedView] = useNocPresentationValue(field ?? "liveView");
  const view = sharedView ?? (field ? syncedView : localView);
  const latest = useRef(view);
  latest.current = view;
  const setView = (update: NocView | ((value: NocView) => NocView)) => {
    if (!enabled) return;
    const next = typeof update === "function" ? update(latest.current) : update;
    latest.current = next;
    if (onViewChange) onViewChange(next);
    else if (field) setSyncedView(next);
    else setLocalView(next);
  };
  const element = useRef<HTMLElement | null>(null);
  const [rect, setRect] = useState({ left: 0, top: 0, width: 0, height: 0 });
  useEffect(() => {
    if (!open || !element.current) return;
    const update = () => {
      const r = element.current?.getBoundingClientRect();
      if (r) setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, view]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ratio: number } | null>(null);
  const suppressClick = useRef(false);
  const cancel = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => { if (!enabled) { cancel(); setOpen(false); drag.current = null; suppressClick.current = false; } }, [enabled]);
  useEffect(() => {
    setHost(document.body);
    const closeOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== name) setOpen(false);
    };
    window.addEventListener("noc-edit-element", closeOther);
    return () => {
      cancel();
      window.removeEventListener("noc-edit-element", closeOther);
    };
  }, [name]);
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent("noc-edit-element", { detail: name }));
  }, [open, name]);
  useEffect(() => {
    if (open) onEditingChange?.(true);
    return () => {
      if (open) onEditingChange?.(false);
    };
  }, [open, onEditingChange]);
  const moveBy = (x: number, y: number) => setView((v) => ({ ...v, x: v.x + x, y: v.y + y }));
  const scaleTo = (scale: number) => {
    if (Number.isFinite(scale))
      setView((v) => ({ ...v, scale: Math.max(0.1, Math.min(4, scale)) }));
  };
  return (
    <>
      {cloneElement(children, {
        ref: (node: HTMLElement | null) => {
          element.current = node;
        },
        "data-noc-editable": name,
        "data-testid": name,
        "aria-label": children.props["aria-label"] ?? name,
        tabIndex: children.props.tabIndex ?? 0,
        className: `${children.props.className ?? ""} noc-editable${open ? " is-editing" : ""}`,
        style: {
          ...children.props.style,
          ...(view.x !== 0 ||
          view.y !== 0 ||
          view.scale !== 1 ||
          view.width !== 1 ||
          view.height !== 1
            ? {
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})${view.width !== 1 || view.height !== 1 ? ` scale(${view.width}, ${view.height})` : ""}`,
              }
            : {}),
        },
        onContextMenu: (e) => e.preventDefault(),
        onPointerDownCapture: (e) => {
          if (!enabled) return;
          if (
            (e.target as HTMLElement).closest("[data-noc-editable]") !== e.currentTarget ||
            (e.target as HTMLElement).closest("[data-noc-city]")
          )
            return;
          if (e.pointerType === "mouse" && e.button !== 0) return;
          cancel();
          suppressClick.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          if (open) {
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              ratio: rect.width ? (e.currentTarget.offsetWidth * view.scale) / rect.width : 1,
            };
            suppressClick.current = true;
          } else {
            hold.current = setTimeout(() => {
              hold.current = null;
              suppressClick.current = true;
              setOpen(true);
            }, 600);
          }
        },
        onPointerMoveCapture: (e) => {
          if ((e.target as HTMLElement).closest("[data-noc-editable]") !== e.currentTarget) return;
          if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel();
          const previous = drag.current;
          if (!previous) return;
          e.stopPropagation();
          moveBy(
            (e.clientX - previous.x) * previous.ratio,
            (e.clientY - previous.y) * previous.ratio,
          );
          drag.current = { ...previous, x: e.clientX, y: e.clientY };
        },
        onPointerUpCapture: () => {
          cancel();
          drag.current = null;
        },
        onPointerCancel: () => {
          cancel();
          drag.current = null;
        },
        onLostPointerCapture: () => {
          cancel();
          drag.current = null;
        },
        onClickCapture: (e) => {
          if (
            (e.target as HTMLElement).closest("[data-noc-editable]") !== e.currentTarget ||
            (e.target as HTMLElement).closest("[data-noc-city]")
          )
            return;
          if (suppressClick.current || open) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        },
        onKeyDown: (e) => {
          if (!enabled) return;
          if (e.target !== e.currentTarget) return;
          if (e.key === "Escape") setOpen(false);
          else if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen(true);
          }
        },
      })}
      {enabled && open &&
        host &&
        createPortal(
          <section
            className="noc-element-tools"
            dir="rtl"
            role="dialog"
            aria-label={`تحكم ${name}`}
          >
            <strong>{name}</strong>
            {tools}
            <label>
              الحجم{" "}
              <input
                aria-label={`حجم ${name}`}
                type="range"
                min="10"
                max="400"
                step="5"
                value={Math.round(view.scale * 100)}
                onChange={(e) => scaleTo(Number(e.target.value) / 100)}
              />
            </label>
            <label>
              النسبة %{" "}
              <input
                aria-label={`نسبة حجم ${name}`}
                type="number"
                min="10"
                max="400"
                value={Math.round(view.scale * 100)}
                onChange={(e) => scaleTo(Number(e.target.value) / 100)}
              />
            </label>
            {stretch && (
              <>
                <label>
                  العرض %{" "}
                  <input
                    aria-label={`عرض ${name}`}
                    type="number"
                    min="25"
                    max="300"
                    value={Math.round(view.width * 100)}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n))
                        setView((v) => ({ ...v, width: Math.max(0.25, Math.min(3, n / 100)) }));
                    }}
                  />
                </label>
                <label>
                  الارتفاع %{" "}
                  <input
                    aria-label={`ارتفاع ${name}`}
                    type="number"
                    min="25"
                    max="300"
                    value={Math.round(view.height * 100)}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n))
                        setView((v) => ({ ...v, height: Math.max(0.25, Math.min(3, n / 100)) }));
                    }}
                  />
                </label>
                <p>تغيير المقاس يطبق على جميع العناصر المماثلة</p>
              </>
            )}
            <div className="noc-element-buttons">
              <button
                type="button"
                aria-label={`تكبير ${name}`}
                onClick={() => scaleTo(view.scale + 0.1)}
              >
                +
              </button>
              <button
                type="button"
                aria-label={`تصغير ${name}`}
                onClick={() => scaleTo(view.scale - 0.1)}
              >
                −
              </button>
              <button
                type="button"
                aria-label={`تحريك ${name} لأعلى`}
                onClick={() => moveBy(0, -20)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`تحريك ${name} لأسفل`}
                onClick={() => moveBy(0, 20)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`تحريك ${name} لليمين`}
                onClick={() => moveBy(20, 0)}
              >
                →
              </button>
              <button
                type="button"
                aria-label={`تحريك ${name} لليسار`}
                onClick={() => moveBy(-20, 0)}
              >
                ←
              </button>
            </div>
            <p>اسحب العنصر لتحريكه</p>
            <div className="noc-element-buttons">
              <button type="button" onClick={() => setView(initial)}>
                إعادة الحجم والمكان
              </button>
              <button type="button" onClick={() => setOpen(false)}>
                إنهاء التعديل
              </button>
            </div>
          </section>,
          host,
        )}
      {enabled && open &&
        stretch &&
        host &&
        createPortal(
          <div
            className="noc-resize-overlay"
            style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
          >
            {["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((edge) => (
              <button
                key={edge}
                type="button"
                className={`noc-resize-handle edge-${edge}`}
                aria-label={`تمديد ${name} ${edgeNames[edge]}`}
                onKeyDown={(e) => {
                  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
                    e.preventDefault();
                    const d = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -0.05 : 0.05;
                    setView((v) => ({
                      ...v,
                      width: Math.max(
                        0.25,
                        Math.min(3, v.width + (edge.includes("e") || edge.includes("w") ? d : 0)),
                      ),
                      height: Math.max(
                        0.25,
                        Math.min(3, v.height + (edge.includes("n") || edge.includes("s") ? d : 0)),
                      ),
                    }));
                  }
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const target = e.currentTarget;
                  const x = e.clientX,
                    y = e.clientY,
                    base = { ...latest.current };
                  const move = (event: PointerEvent) => {
                    const dx = (event.clientX - x) / Math.max(1, rect.width),
                      dy = (event.clientY - y) / Math.max(1, rect.height);
                    setView({
                      ...base,
                      width: Math.max(
                        0.25,
                        Math.min(
                          3,
                          base.width *
                            (1 + (edge.includes("e") ? dx : edge.includes("w") ? -dx : 0)),
                        ),
                      ),
                      height: Math.max(
                        0.25,
                        Math.min(
                          3,
                          base.height *
                            (1 + (edge.includes("s") ? dy : edge.includes("n") ? -dy : 0)),
                        ),
                      ),
                    });
                  };
                  const end = () => {
                    target.removeEventListener("pointermove", move);
                    target.removeEventListener("pointerup", end);
                    target.removeEventListener("pointercancel", end);
                  };
                  target.addEventListener("pointermove", move);
                  target.addEventListener("pointerup", end);
                  target.addEventListener("pointercancel", end);
                }}
              />
            ))}
          </div>,
          host,
        )}
    </>
  );
}
