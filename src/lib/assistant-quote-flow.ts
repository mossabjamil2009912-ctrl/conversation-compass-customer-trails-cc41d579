import {
  customerQuote,
  type AnswerValue,
  type QuoteContext,
  type QuoteState,
  type QuoteResult,
} from "./customer-quote-engine";
import { normalizeBotInput } from "./customer-quote-bot";
export type QuoteFact = { step: string; value: AnswerValue };
export const quoteText = (s: string) =>
  normalizeBotInput(s)
    .replace(/[أإآ]/g, "ا")
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/ى/g, "ي")
    .replace(/[٬,](?=\d{3}(?:\D|$))/g, "");
export const wantsQuote = (s: string) =>
  /عرض|منظوم.*مناسب|(?:اريد|جهز|هات).*منظوم|استهلك|استهلاكي|استهلاك|فاتور|ديزل.*\d|quote/i.test(
    quoteText(s),
  );
export const wantsStudy = (s: string) => /دراس|مخطط|SLD|PVsyst/i.test(s);
export const wantsQuoteFile = (s: string) =>
  /^(?:ارسل(?:ه|ها|لي)?\s*)?(?:الملف|ملف العرض|عرض السعر|pdf)\s*[؟?!]*$/i.test(quoteText(s));
/** Only the canonical engine validates answers, options, quantities and prices. */
export function advanceQuote(state: QuoteState, facts: QuoteFact[], context: QuoteContext) {
  let result = customerQuote({ state, action: "refresh" }, context);
  const used = new Set<string>();
  for (let i = 0; i < 80 && !result.step.terminal; i++) {
    const fact = facts.find((f) => f.step === result.step.id && !used.has(f.step));
    if (!fact) break;
    const next = customerQuote(
      { state: result.state, action: "answer", value: fact.value },
      context,
    );
    if (next.error) {
      result = next;
      break;
    }
    used.add(fact.step);
    result = next;
  }
  return { result, remaining: facts.filter((f) => !used.has(f.step)) };
}
const NUMBERS: Record<string, number> = {
  الف: 1000,
  الفين: 2000,
  خمسة: 5,
  عشر: 10,
  عشرة: 10,
  عشرين: 20,
  عشرون: 20,
  ثلاثين: 30,
  ثلاثون: 30,
  اربعين: 40,
  اربعون: 40,
  خمسين: 50,
  خمسون: 50,
  ستين: 60,
  ستون: 60,
  سبعين: 70,
  سبعون: 70,
  ثمانين: 80,
  ثمانون: 80,
  تسعين: 90,
  تسعون: 90,
  مية: 100,
  مائة: 100,
  مئتين: 200,
  ميتين: 200,
};
export function statedNumber(s: string): number | null {
  const t = quoteText(s).trim();
  const m = t.match(/^(\d+(?:\.\d+)?|\S+)(?:\s+(الف|الاف|مليون))?/);
  if (!m) return null;
  const n = /^\d/.test(m[1] ?? "") ? Number(m[1]) : NUMBERS[m[1] ?? ""];
  if (n === undefined || !Number.isFinite(n)) return null;
  return n * (m[2] === "مليون" ? 1_000_000 : m[2] ? 1000 : 1);
}
/** Deterministic extraction for unambiguous inputs; richer language uses the contextual extractor. */
export function simpleFacts(text: string, step: string): QuoteFact[] {
  const t = quoteText(text),
    facts: QuoteFact[] = [];
  const add = (step: string, value: AnswerValue) => facts.push({ step, value });
  const system = /(?:سكني|منزلي)/.test(t) ? "res" : /تجاري/.test(t) ? "com" : undefined;
  if (system) add("system", system);
  const bill = t.match(
    /(?:فاتورتي|فاتورة|ادفع)(?:\s+(?:الشهرية|شهريا|شهري|كل شهر|هي|تساوي))?\s*[:=]?\s*(.+)/,
  );
  const energy = t.match(
    /(?:استهلك|استهلاكي|استهلاك)(?:\s+(?:الشهري|اليومي|شهريا|شهري|يوميا|يومي|كل شهر|كل يوم|هو|هي))?\s*[:=]?\s*(.+)/,
  );
  const diesel =
    /ديزل|لتر/.test(t) &&
    (t.match(/(?:ديزل|لتر)(?:\s+(?:شهريا|يوميا))?\s*[:=]?\s*(.+)/)?.[1] ??
      t.match(/([\d.]+\s*(?:الف)?)(?=\s*لتر)/)?.[1]);
  const source = bill?.[1] ?? (typeof diesel === "string" ? diesel : energy?.[1]);
  const n = source ? statedNumber(source) : null;
  if (n !== null) {
    add("method", bill ? "bill" : diesel ? "diesel" : "kwh");
    if (!bill && !diesel) {
      if (/شهر/.test(t)) add("unit", "month");
      else if (/يوم/.test(t)) add("unit", "day");
      else if (/بالساعة|بالساعه/.test(t)) add("unit", "hour");
    }
    // Non-month diesel is handled by the contextual extractor, never silently monthly.
    if (!(diesel && /يوم|اسبوع|سنة/.test(t))) add("value", n);
  }
  if (/نص نهار.*نص ليل|نصف.*نصف|متساوي|بالتساوي/.test(t)) add("night", "50");
  const ratio = t.match(/(30|50|70)\s*%?\s*(?:بالليل|ليلا|ليل)/);
  const day = t.match(/(30|50|70)\s*%?\s*(?:بالنهار|نهارا|نهار)/);
  if (ratio) add("night", ratio[1]!);
  else if (day) add("night", String(100 - Number(day[1])));
  const load = t.match(
    /(?:حمل الذروة|حمل.*?الذروة|اقصي حمل|اقصى حمل|الحمل)(?:\s+(?:هو|عندي|التشغيلي))?\s*[:=]?\s*(\d+(?:\.\d+)?)/,
  );
  if (load) add("load", Number(load[1]));
  if (/بدون اضافات|لا اريد اضافات|بلا اضافات/.test(t)) add("extras", {});
  if (/هاي فولت|جهد عالي|\bhv\b/i.test(t)) add("voltage", "hv");
  else if (/لو فولت|جهد منخفض|\blv\b/i.test(t)) add("voltage", "lv");
  if (/^\d+(?:\.\d+)?$/.test(t) && ["value", "load"].includes(step)) add(step, Number(t));
  return facts;
}
export function inferQuoteSystem(facts: QuoteFact[], context: QuoteContext): "res" | "com" | null {
  const method = facts.find((f) => f.step === "method")?.value;
  if (method === "kwh" || method === "diesel") return "com";
  const value = Number(facts.find((f) => f.step === "value")?.value);
  if (method !== "bill" || !(value > 0)) return null;
  const max = Math.max(...context.formulas.resRanges.flat());
  return value <= max * context.formulas.days * context.price ? "res" : "com";
}
const AUTO_EQUIPMENT = new Set([
  "inverter-brand",
  "inverter",
  "preset-inverter",
  "preset-phase",
  "battery",
  "storage-group",
  "storage",
]);
/** Prefer the first suitable canonical recommendation, never an arbitrary product or AI calculation. */
export function advanceSmartQuote(state: QuoteState, facts: QuoteFact[], context: QuoteContext) {
  let { result, remaining } = advanceQuote(state, facts, context);
  const automatic: string[] = [];
  for (let i = 0; i < 40 && !result.step.terminal && !result.error; i++) {
    const step = result.step;
    // Explicit invalid preference must be clarified, not replaced automatically.
    if (remaining.some((f) => f.step === step.id)) break;
    let value: AnswerValue | undefined;
    if (step.id === "inverter-mode") {
      value = result.type === "com" || facts.some((f) => f.step === "load") ? "load" : "pick";
    } else if (AUTO_EQUIPMENT.has(step.id)) value = step.options.find((o) => !o.disabled)?.id;
    if (value === undefined || !step.options.some((o) => o.id === value && !o.disabled)) break;
    automatic.push(step.id);
    const next = advanceQuote(result.state, [{ step: step.id, value }, ...remaining], context);
    result = next.result;
    remaining = next.remaining;
  }
  return { result, remaining, automatic };
}
/** Replays explicit facts so only dependent/invalid decisions are replaced after a correction. */
export function reconcileQuoteFacts(
  state: QuoteState,
  pending: QuoteFact[],
  incoming: QuoteFact[],
  automatic: string[],
  inferredSystem: boolean,
  context: QuoteContext,
) {
  const previous = [...state.answers, ...pending].filter(
    (f) => !automatic.includes(f.step) && !(inferredSystem && f.step === "system"),
  );
  let facts = [...previous.filter((f) => !incoming.some((n) => n.step === f.step)), ...incoming];
  const method = facts.find((f) => f.step === "method")?.value;
  if (method && method !== "kwh")
    facts = facts.filter((f) => f.step !== "unit" && f.step !== "value-hours");
  const explicit = facts.find((f) => f.step === "system");
  const inferred = !explicit && inferQuoteSystem(facts, context);
  if (inferred) facts.unshift({ step: "system", value: inferred });
  return { facts, inferredSystem: !!inferred };
}
export const STUDY_CONTACT = "967785588400";
export const studyWhatsAppLink = (code: string) =>
  `https://wa.me/${STUDY_CONTACT}?text=${encodeURIComponent(`السلام عليكم، أرجو تجهيز دراسة المنظومة والمخطط الفني للرمز: ${code}`)}`;
export const studyDue = (receivedAt: number) => new Date(receivedAt + 5 * 60_000).toISOString();
