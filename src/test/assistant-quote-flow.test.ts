import { describe, it, expect } from "vitest";
import {
  advanceQuote,
  advanceSmartQuote,
  reconcileQuoteFacts,
  inferQuoteSystem,
  statedNumber,
  wantsQuoteFile,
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

describe("owner's contextual classification and automatic choice rules", () => {
  const live = { ...context, formulas: mergeFormulas({ days: 30, lvMaxNightKwh: 45 }) };
  it("reads Arabic digits and thousands and infers residential within the live bill maximum", () => {
    const facts = simpleFacts("فاتورتي ٥٠ ألف هات عرض مناسب", "system");
    expect(facts).toContainEqual({ step: "value", value: 50000 });
    const r = reconcileQuoteFacts({ answers: [] }, [], facts, [], false, live);
    expect(r.facts).toContainEqual({ step: "system", value: "res" });
    expect(advanceSmartQuote({ answers: [] }, r.facts, live).result.step.id).not.toBe("system");
    expect(statedNumber("خمسين ألف")).toBe(50000);
    expect(statedNumber("٥٠٬٠٠٠ ريال")).toBe(50000);
  });
  it("classifies the boundary and follows changed prices and days", () => {
    const max = Math.max(...live.formulas.resRanges.flat()) * live.formulas.days * live.price;
    const classify = (value: number, ctx = live) =>
      inferQuoteSystem(
        [
          { step: "method", value: "bill" },
          { step: "value", value },
        ],
        ctx,
      );
    expect(classify(max - 1)).toBe("res");
    expect(classify(max)).toBe("res");
    expect(classify(max + 1)).toBe("com");
    expect(classify(max, { ...live, price: live.price / 2 })).toBe("com");
    expect(classify(max, { ...live, formulas: mergeFormulas({ days: 15 }) })).toBe("com");
  });
  it("treats small monthly kWh and diesel as commercial, without guessing a missing period", () => {
    for (const text of ["أستهلك شهرياً 300 كيلو هات عرض", "ديزل 200 لتر هات عرض"]) {
      const r = reconcileQuoteFacts(
        { answers: [] },
        [],
        simpleFacts(text, "system"),
        [],
        false,
        live,
      );
      expect(r.facts).toContainEqual({ step: "system", value: "com" });
      expect(advanceSmartQuote({ answers: [] }, r.facts, live).result.step.id).not.toBe("system");
    }
    const noPeriod = reconcileQuoteFacts(
      { answers: [] },
      [],
      simpleFacts("استهلك 300 كيلو", "system"),
      [],
      false,
      live,
    );
    expect(advanceSmartQuote({ answers: [] }, noPeriod.facts, live).result.step.id).toBe("unit");
    expect(simpleFacts("ديزل 20 لتر يومياً", "system")).not.toContainEqual({
      step: "value",
      value: 20,
    });
  });
  it("never treats an inverter capacity as consumption", () => {
    expect(simpleFacts("أريد إنفرتر 12 كيلو", "system")).toEqual([]);
    expect(inferQuoteSystem([], live)).toBeNull();
  });
  it("chooses equipment but never assumes night ratio or paid extras", () => {
    const basic = [
      { step: "system", value: "com" },
      { step: "method", value: "kwh" },
      { step: "unit", value: "day" },
      { step: "value", value: 100 },
      { step: "source", value: "none" },
    ];
    expect(advanceSmartQuote({ answers: [] }, basic, live).result.step.id).toBe("night");
    const next = advanceSmartQuote(
      { answers: [] },
      [...basic, { step: "night", value: "50" }],
      live,
    );
    expect(next.result.step.id).toBe("load");
    const sized = advanceSmartQuote(
      { answers: [] },
      [...basic, { step: "night", value: "50" }, { step: "load", value: 25 }],
      live,
    );
    expect(sized.result.step.id).toBe("extras");
    expect(sized.automatic).toContain("inverter");
    expect(sized.result.state.answers.some((f) => f.step === "extras")).toBe(false);
    const completed = advanceSmartQuote(
      { answers: [] },
      [
        ...basic,
        { step: "night", value: "50" },
        { step: "load", value: 25 },
        { step: "extras", value: {} },
      ],
      live,
    );
    expect(completed.result.step.terminal).toBe(true);
    expect(completed.result.lines.length).toBeGreaterThan(0);
    const direct = advanceQuote({ answers: [] }, completed.result.state.answers, live).result;
    expect(completed.result.lines).toEqual(direct.lines);
  });
  it("replays corrections while preserving explicit ratio and peak load", () => {
    const original = reconcileQuoteFacts(
      { answers: [] },
      [],
      [
        ...simpleFacts("فاتورتي 50 ألف", "system"),
        { step: "night", value: "50" },
        { step: "load", value: 6 },
      ],
      [],
      false,
      live,
    );
    const first = advanceSmartQuote({ answers: [] }, original.facts, live);
    const corrected = reconcileQuoteFacts(
      first.result.state,
      first.remaining,
      simpleFacts("لا، فاتورتي 70 ألف", first.result.step.id),
      first.automatic,
      true,
      live,
    );
    expect(corrected.facts.find((f) => f.step === "value")?.value).toBe(70000);
    expect(corrected.facts).toContainEqual({ step: "night", value: "50" });
    expect(corrected.facts).toContainEqual({ step: "load", value: 6 });
    expect(corrected.facts.filter((f) => f.step === "system")).toEqual([
      { step: "system", value: "res" },
    ]);
    const switchType = reconcileQuoteFacts(
      first.result.state,
      first.remaining,
      simpleFacts("لا، استهلك شهرياً 300 كيلو", first.result.step.id),
      first.automatic,
      true,
      live,
    );
    expect(switchType.facts).toContainEqual({ step: "system", value: "com" });
    expect(switchType.facts).toContainEqual({ step: "unit", value: "month" });
  });
  it("honours explicit system and equipment choices and rejects an invalid preference", () => {
    const facts = reconcileQuoteFacts(
      { answers: [] },
      [],
      simpleFacts("سكني استهلك شهرياً 300 كيلو", "system"),
      [],
      false,
      live,
    );
    expect(facts.inferredSystem).toBe(false);
    expect(facts.facts).toContainEqual({ step: "system", value: "res" });
    const ready = [
      { step: "system", value: "com" },
      { step: "method", value: "kwh" },
      { step: "unit", value: "day" },
      { step: "value", value: 100 },
      { step: "source", value: "none" },
      { step: "night", value: "50" },
      { step: "load", value: 25 },
      { step: "inverter-brand", value: "SOLIS" },
    ];
    const picked = advanceSmartQuote({ answers: [] }, ready, live);
    expect(picked.result.state.answers).toContainEqual({ step: "inverter-brand", value: "SOLIS" });
    expect(picked.result.lines.some((l) => /^INV_SOLIS/.test(l.key))).toBe(true);
    const invalid = advanceSmartQuote(
      { answers: [] },
      [
        ...ready.filter((f) => f.step !== "inverter-brand"),
        { step: "inverter", value: "INVENTED_PRODUCT" },
      ],
      live,
    );
    expect(invalid.result.step.id).toBe("inverter");
    expect(invalid.result.error).toBeTruthy();
  });
  it("routes bill and PDF requests without relying on one fixed phrase", () => {
    expect(wantsQuote("فاتورة 50 ألف")).toBe(true);
    expect(wantsQuote("ديزل 200 لتر")).toBe(true);
    expect(wantsQuoteFile("Pdf")).toBe(true);
    expect(wantsQuoteFile("ارسل الملف")).toBe(true);
    expect(wantsQuoteFile("ارسل دليله")).toBe(false);
  });
});
