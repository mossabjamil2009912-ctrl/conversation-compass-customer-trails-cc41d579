import {
  customerQuote,
  type AnswerValue,
  type QuoteContext,
  type QuoteState,
} from "./customer-quote-engine";
import { normalizeBotInput } from "./customer-quote-bot";
export type QuoteFact = { step: string; value: AnswerValue };
export const wantsQuote = (s: string) =>
  /عرض\s*(?:سعر|مناسب)|هات.*عرض|منظوم.*مناسب|اريد.*منظوم|أريد.*منظوم|استهلك|استهلاكي|استهلاك.*\d|quote/i.test(
    normalizeBotInput(s),
  );
export const wantsStudy = (s: string) => /دراس|مخطط|SLD|PVsyst/i.test(s);
/** Only the canonical engine chooses the next step, validates answers, and calculates prices. */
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
    if (next.error) break;
    used.add(fact.step);
    result = next;
  }
  return { result, remaining: facts.filter((f) => !used.has(f.step)) };
}
export function simpleFacts(text: string, step: string): QuoteFact[] {
  const t = normalizeBotInput(text);
  const match = t.match(/(?:استهلك|استهلاكي|استهلاك)[^\d]{0,25}(\d+(?:\.\d+)?)/);
  const unit = t.match(/شهري|شهر|يومي|يوم/);
  if (match && unit)
    return [
      { step: "method", value: "kwh" },
      { step: "unit", value: /شهر/.test(unit[0]) ? "month" : "day" },
      { step: "value", value: Number(match[1]) },
    ];
  if (/^\d+(?:\.\d+)?$/.test(t) && ["value", "load"].includes(step))
    return [{ step, value: Number(t) }];
  return [];
}
export const STUDY_CONTACT = "967785588400";
export const studyWhatsAppLink = (code: string) =>
  `https://wa.me/${STUDY_CONTACT}?text=${encodeURIComponent(`السلام عليكم، أرجو تجهيز دراسة المنظومة والمخطط الفني للرمز: ${code}`)}`;
export const studyDue = (receivedAt: number) => new Date(receivedAt + 5 * 60_000).toISOString();
