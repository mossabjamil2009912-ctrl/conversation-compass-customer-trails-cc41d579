import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useNocEditAccess } from "./NocEditAccess";

export function NocCityLabel({
  name,
  color,
  pickerColor,
  onColorChange,
  onEditingChange,
}: {
  name: string;
  color: string;
  /** Hex swatch shown in the colour dialog when the label's own colour comes from the theme. */
  pickerColor?: string;
  onColorChange: (color: string) => void;
  onEditingChange: (open: boolean) => void;
}) {
  const { enabled } = useNocEditAccess();
  const dialogColor = pickerColor ?? color;
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const cancel = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => { if (!enabled) { cancel(); setOpen(false); } }, [enabled]);
  useEffect(() => {
    setHost(document.body);
    return cancel;
  }, []);
  useEffect(() => {
    if (open) onEditingChange(true);
    return () => {
      if (open) onEditingChange(false);
    };
  }, [open, onEditingChange]);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("noc-edit-element", close);
    return () => window.removeEventListener("noc-edit-element", close);
  }, []);
  return (
    <>
      <b
        data-testid="اسم المدينة"
        data-noc-city="true"
        tabIndex={0}
        className="noc-city-label"
        style={{ color }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!enabled) return;
          e.stopPropagation();
          cancel();
          start.current = { x: e.clientX, y: e.clientY };
          hold.current = setTimeout(() => {
            window.dispatchEvent(new CustomEvent("noc-edit-element", { detail: "city-color" }));
            setOpen(true);
          }, 600);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          cancel();
        }}
        onPointerCancel={cancel}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (!enabled) return;
          e.stopPropagation();
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            window.dispatchEvent(new CustomEvent("noc-edit-element", { detail: "city-color" }));
            setOpen(true);
          }
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {name}
      </b>
      {enabled && open &&
        host &&
        createPortal(
          <section
            role="dialog"
            aria-label="لون أسماء المدن"
            className="noc-element-tools"
            dir="rtl"
          >
            <strong>لون جميع أسماء المدن</strong>
            <label>
              اختر أي لون
              <input
                type="color"
                aria-label="لون جميع أسماء المدن"
                value={dialogColor}
                onChange={(e) => onColorChange(e.target.value)}
              />
            </label>
            <label>
              رمز اللون
              <input
                aria-label="رمز لون المدن"
                defaultValue={dialogColor}
                onChange={(e) => {
                  if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onColorChange(e.target.value);
                }}
              />
            </label>
            <button onClick={() => onColorChange("#ffffff")}>إعادة اللون الأبيض</button>
            <button onClick={() => setOpen(false)}>إنهاء التعديل</button>
          </section>,
          host,
        )}
    </>
  );
}
