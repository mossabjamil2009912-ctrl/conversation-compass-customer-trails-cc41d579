import { describe, it, expect } from "vitest";
import {
  advanceQuote,
  simpleFacts,
  studyDue,
  studyWhatsAppLink,
  wantsQuote,
} from "@/lib/assistant-quote-flow";
import { customerQuote, type QuoteContext, type AnswerValue } from "@/lib/customer-quote-engine";
import { mergeFormulas } from "@/lib/formulas";
import snapshot from "../../data/backup/catalog_items.json";
import type { CatItem } from "@/lib/auto-rules";
const context: QuoteContext = {
  items: snapshot as CatItem[],
  formulas: mergeFormulas({ lvMaxNightKwh: 45 }),
  price: 290,
  hidden: [],
};
describe("assistant uses the exact customer path", () => {
  it("retains 300 monthly without inventing a system or missing inputs", () => {
    const facts = simpleFacts("انا استهلك شهريا 300 كيلو هات لي عرض مناسب", "system");
    expect(wantsQuote("انا استهلك شهريا 300 كيلو هات لي عرض مناسب")).toBe(true);
    expect(facts).toContainEqual({ step: "value", value: 300 });
    const start = advanceQuote({ answers: [] }, facts, context);
    expect(start.result.step.id).toBe("system");
    const next = advanceQuote(
      { answers: [] },
      [{ step: "system", value: "com" }, ...facts],
      context,
    );
    expect(next.result.step.id).toBe("source");
    expect(next.result.state.answers.find((a) => a.step === "value")?.value).toBe(300);
  });
  it("asks only the engine next step and skips HV/LV above 45 night kWh", () => {
    const common = [
      { step: "system", value: "com" },
      { step: "method", value: "kwh" },
      { step: "unit", value: "day" },
      { step: "source", value: "none" },
      { step: "night", value: "50" },
    ];
    expect(
      advanceQuote({ answers: [] }, [...common, { step: "value", value: 90 }], context).result.step
        .id,
    ).toBe("voltage");
    expect(
      advanceQuote({ answers: [] }, [...common, { step: "value", value: 91 }], context).result.step
        .id,
    ).toBe("inverter-mode");
  });
  it("rejects invalid answers without skipping the missing step", () => {
    const r = advanceQuote(
      { answers: [] },
      [
        { step: "system", value: "fake" },
        { step: "value", value: 300 },
      ],
      context,
    );
    expect(r.result.state.answers).toEqual([]);
    expect(r.result.step.id).toBe("system");
  });
  it("accepts all supplied inputs without asking again and keeps official prices", () => {
    let direct = customerQuote({ state: { answers: [] }, action: "refresh" }, context);
    const facts: { step: string; value: AnswerValue }[] = [
      { step: "system", value: "com" },
      { step: "method", value: "kwh" },
      { step: "unit", value: "day" },
      { step: "value", value: 100 },
      { step: "source", value: "none" },
      { step: "night", value: "50" },
      { step: "inverter-mode", value: "pick" },
    ];
    for (const f of facts)
      direct = customerQuote({ state: direct.state, action: "answer", value: f.value }, context);
    for (let i = 0; i < 30 && !direct.step.terminal; i++) {
      const value = direct.step.multi ? {} : direct.step.options[0]?.id;
      if (value === undefined) throw new Error(direct.step.id);
      facts.push({ step: direct.step.id, value });
      direct = customerQuote({ state: direct.state, action: "answer", value }, context);
    }
    const r = advanceQuote({ answers: [] }, facts, context).result;
    expect(r.step.terminal).toBe(true);
    expect(r.lines).toEqual(direct.lines);
  });
  it("builds the owner's WhatsApp link and schedules exactly five minutes after code receipt", () => {
    expect(studyDue(0)).toBe("1970-01-01T00:05:00.000Z");
    const url = new URL(studyWhatsAppLink("ACT-ABCDEFGH23"));
    expect(url.pathname).toBe("/967785588400");
    expect(url.searchParams.get("text")).toContain("ACT-ABCDEFGH23");
  });
});
