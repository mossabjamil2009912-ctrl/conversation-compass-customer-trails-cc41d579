import { defaultNocPresentation, nocTickerFonts, type NocPresentation } from "@/lib/noc-presentation";
import { useNocPresentationValue } from "./NocPresentationSync";

export function NocTickerTypography() {
  const [font, setFont] = useNocPresentationValue("tickerFont");
  const [size, setSize] = useNocPresentationValue("tickerFontSize");
  const [bold, setBold] = useNocPresentationValue("tickerBold");
  return (
    <>
      <label>
        نوع خط الشريط
        <select aria-label="نوع خط الشريط" value={font}
          onChange={(e) => setFont(e.target.value as NocPresentation["tickerFont"])}>
          {Object.entries(nocTickerFonts).map(([value, option]) => (
            <option key={value} value={value}>{option.label}</option>
          ))}
        </select>
      </label>
      <label>
        حجم خط الشريط: {size}
        <input aria-label="حجم خط الشريط" type="range" min="12" max="36" step="1"
          value={size} onChange={(e) => setSize(Number(e.target.value))} />
      </label>
      <div className="noc-element-buttons">
        <button type="button" aria-pressed={bold} onClick={() => setBold(!bold)}>خط عريض (Bold)</button>
        <button type="button" onClick={() => {
          setFont(defaultNocPresentation.tickerFont);
          setSize(defaultNocPresentation.tickerFontSize);
          setBold(defaultNocPresentation.tickerBold);
        }}>استعادة الخط الأصلي</button>
      </div>
    </>
  );
}