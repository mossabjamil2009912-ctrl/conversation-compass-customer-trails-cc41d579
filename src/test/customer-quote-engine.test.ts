import { describe, expect, it } from "vitest";
import {
  customerQuote,
  type QuoteContext,
  type QuoteResult,
  type AnswerValue,
} from "@/lib/customer-quote-engine";
import { mergeFormulas, F } from "@/lib/formulas";
import { visId } from "@/lib/customer-link";
import { botQuoteTurn, quoteWhatsApp, botQuoteSchema } from "@/lib/customer-quote-bot";
import {
  makeCustomerQuoteState,
  readCustomerQuoteState,
  makeCustomerToken,
  readCustomerToken,
} from "@/lib/customer-link.server";
import snapshot from "../../data/backup/catalog_items.json";
import type { CatItem } from "@/lib/auto-rules";
const context = (hidden: string[] = [], limit = 45): QuoteContext => ({
  items: snapshot as CatItem[],
  formulas: mergeFormulas({ lvMaxNightKwh: limit }),
  price: 290,
  hidden,
});
const start = (ctx = context()) =>
  customerQuote({ state: { answers: [] }, action: "refresh" }, ctx);
const answer = (r: QuoteResult, value: AnswerValue, ctx = context()) =>
  customerQuote({ state: r.state, action: "answer", value }, ctx);
function commercial(need: number, pct = "50", ctx = context()) {
  let r = start(ctx);
  r = answer(r, "com", ctx);
  r = answer(r, "kwh", ctx);
  r = answer(r, "day", ctx);
  r = answer(r, need, ctx);
  r = answer(r, "none", ctx);
  return answer(r, pct, ctx);
}
function finish(r: QuoteResult, ctx = context()) {
  for (let i = 0; i < 30 && !r.step.terminal; i++) {
    const value = r.step.multi ? {} : r.step.options[0]?.id;
    if (value === undefined) throw new Error(`Cannot finish ${r.step.id}: ${r.step.title}`);
    r = answer(r, value, ctx);
  }
  return r;
}
describe("one customer and bot step engine", () => {
  it("uses the same system choices including coming-soon systems", () => {
    expect(start().step.options.map((o) => o.id)).toEqual(["res", "com", "ind", "agr", "med"]);
    expect(answer(start(), "ind").step.id).toBe("soon");
    expect(answer(start(), "agr").step.id).toBe("soon");
  });
  it("asks source and night before commercial voltage", () => {
    let r = start();
    r = answer(r, "com");
    r = answer(r, "kwh");
    r = answer(r, "day");
    r = answer(r, 90);
    expect(r.step.id).toBe("source");
    r = answer(r, "none");
    expect(r.step.id).toBe("night");
    r = answer(r, "50");
    expect(r.step.id).toBe("voltage");
    expect(r.step.options.map((o) => o.id)).toEqual(["hv", "lv"]);
  });
  it("keeps both voltages at 45 total night kWh and skips above it", () => {
    expect(commercial(90).step.id).toBe("voltage");
    expect(commercial(90.02).step.id).toBe("inverter-mode");
    const r = finish(answer(commercial(100), "pick"));
    expect(r.step.terminal).toBe(true);
    expect(r.lines.some((l) => /^INV_.*_HV$/.test(l.key))).toBe(true);
  });
  it("honours a changed night limit without mutating shared formulas", () => {
    const old = F.lvMaxNightKwh;
    expect(commercial(100, "50", context([], 60)).step.id).toBe("voltage");
    expect(commercial(122, "50", context([], 60)).step.id).toBe("inverter-mode");
    expect(F.lvMaxNightKwh).toBe(old);
  });
  it("sums all hourly night energy, not hourly load", () => {
    let r = start();
    for (const v of ["com", "kwh", "hour"]) r = answer(r, v);
    r = answer(r, { from: 20, to: 6, kw: 5 });
    r = answer(r, "none");
    expect(r.daily).toBe(50);
    expect(r.step.id).toBe("inverter-mode");
  });
  it("skips hidden inverter brand using Deye and Back passes the hidden page", () => {
    const ctx = context([visId("p", "اختر ماركة الإنفرتر:"), visId("b", "سوليس")]);
    let r = commercial(100, "50", ctx);
    r = answer(r, "pick", ctx);
    expect(r.step.id).toBe("inverter");
    expect(r.step.options.every((o) => o.id.includes("DEYE"))).toBe(true);
    const back = customerQuote({ state: r.state, action: "back" }, ctx);
    expect(back.step.id).toBe("inverter-mode");
    expect(back.state.answers.some((a) => a.step === "inverter-brand")).toBe(false);
  });
  it("includes grounding once, never offers its cancellation", () => {
    const r = finish(answer(commercial(100), "pick"));
    const ground = context()
      .items.filter((i) => i.category === "grounding")
      .map((i) => i.key);
    expect(ground.length).toBeGreaterThan(0);
    for (const k of ground) expect(r.lines.filter((l) => l.key === k)).toHaveLength(1);
    expect(r.lines.some((l) => l.qty <= 0)).toBe(false);
  });
  it("skips hidden battery choice and retains the configured product", () => {
    const ctx = context([
      visId("p", "اختر نوع البطارية:"),
      visId("b", "Pylontech UF5000 (5.12 kWh)"),
    ]);
    let r = start(ctx);
    r = answer(r, "res", ctx);
    r = answer(r, 20000, ctx);
    if (r.step.id === "night") r = answer(r, "50", ctx);
    r = finish(r, ctx);
    expect(r.step.terminal).toBe(true);
    expect(r.state.answers.some((a) => a.step === "battery")).toBe(false);
  });
  it("revalidates answers when live visibility changes", () => {
    let r = answer(commercial(100), "pick");
    expect(r.step.id).toBe("inverter-brand");
    r = answer(r, "SOLIS");
    const updated = customerQuote(
      { state: r.state, action: "refresh" },
      context([visId("b", "سوليس")]),
    );
    expect(
      updated.state.answers.some((a) => a.step === "inverter-brand" && a.value === "SOLIS"),
    ).toBe(false);
  });
  it("rejects invalid, hidden and out-of-range answers without advancing", () => {
    expect(answer(start(), "bogus").error).toBeTruthy();
    const r = answer(start(), "res");
    expect(answer(r, 0).step.id).toBe("value");
    expect(answer(r, 0).error).toBeTruthy();
  });
  it("bot and customer produce identical next steps and quote quantities", async () => {
    let web = start();
    let bot = await botQuoteTurn(botQuoteSchema.parse({}), async (q) =>
      customerQuote(q, context()),
    );
    for (let i = 0; i < 30 && !web.step.terminal; i++) {
      expect(bot.step).toEqual(web.step);
      const value =
        web.step.id === "system"
          ? "com"
          : web.step.id === "method"
            ? "kwh"
            : web.step.id === "unit"
              ? "day"
              : web.step.id === "value"
                ? 100
                : web.step.id === "source"
                  ? "none"
                  : web.step.id === "night"
                    ? "50"
                    : web.step.id === "inverter-mode"
                      ? "pick"
                      : web.step.multi
                        ? {}
                        : web.step.options[0]!.id;
      const input = web.step.multi ? "متابعة" : String(value);
      web = answer(web, value);
      bot = await botQuoteTurn(botQuoteSchema.parse({ state: bot.state, input }), async (q) =>
        customerQuote(q, context()),
      );
    }
    expect(bot.step.terminal).toBe(true);
    expect(bot.lines).toEqual(web.lines);
    expect(bot.state).toEqual(web.state);
  });
  it("accepts Arabic numbers and does not lose state on invalid bot replies", async () => {
    const r = answer(start(), "res");
    const run = async (q: Parameters<typeof customerQuote>[0]) => customerQuote(q, context());
    const bot = await botQuoteTurn(botQuoteSchema.parse({ state: r.state, input: "٢٠٠٠٠" }), run);
    expect(bot.state.answers.at(-1)?.value).toBe(20000);
    const bad = await botQuoteTurn(botQuoteSchema.parse({ state: r.state, input: "لا اعرف" }), run);
    expect(bad.state).toEqual(r.state);
    expect(bad.error).toBeTruthy();
  });
  it("keeps full long option names and adheres to WhatsApp limits", () => {
    const step = commercial(90).step;
    const payload = quoteWhatsApp(step, "967700000000");
    expect(payload.type).toBe("text");
    expect(JSON.stringify(payload)).toContain(step.options[0]!.label);
    expect(JSON.stringify(payload)).toContain(step.options[1]!.label);
    const menu = quoteWhatsApp(start().step, "967700000000");
    expect(menu.type).toBe("interactive");
  });
  it("a signed continuation cannot be changed or used with another phone", () => {
    const state = answer(start(), "res").state;
    const token = makeCustomerQuoteState("967700000000", state, "test-secret");
    expect(readCustomerQuoteState("967700000000", token, "test-secret")).toEqual(state);
    expect(readCustomerQuoteState("967700000001", token, "test-secret")).toBeNull();
    expect(readCustomerQuoteState("967700000000", token + "x", "test-secret")).toBeNull();
  });
});

it("resumes links created from the +967 study-phone format", () => {
  const secret = "test-only-secret";
  const token = makeCustomerToken("+967777000111", secret);
  const phone = readCustomerToken(token, secret);
  expect(phone).toBe("967777000111");
  const state = answer(start(), "res").state;
  const signed = makeCustomerQuoteState("+967777000111", state, secret);
  expect(readCustomerQuoteState(phone!, signed, secret)).toEqual(state);
});

it("the bot restart button returns to the same customer system-picker root", async () => {
  const result = finish(answer(commercial(100), "pick"));
  const next = await botQuoteTurn(
    botQuoteSchema.parse({ state: result.state, input: "cq:result:reset" }),
    async (q) => customerQuote(q, context()),
  );
  expect(next.step.id).toBe("system");
  expect(next.state.answers).toEqual([]);
  expect(next.lines).toEqual([]);
});
