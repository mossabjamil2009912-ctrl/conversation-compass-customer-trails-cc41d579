import { beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { mergeFormulas } from "@/lib/formulas";
import snapshot from "../../data/backup/catalog_items.json";
import type { CatItem } from "@/lib/auto-rules";
const mock = vi.hoisted(() => ({
  sessions: new Map<string, Record<string, unknown>>(),
  quotes: new Map<string, string>(),
  ask: vi.fn(),
}));
vi.mock("@/lib/ai.server", () => ({ askAI: mock.ask }));
vi.mock("@/lib/customer-quote.server", () => ({
  loadCustomerQuoteContext: async () => ({
    items: snapshot as CatItem[],
    formulas: mergeFormulas({ days: 30 }),
    price: 290,
    hidden: [],
  }),
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: {
    from: () => {
      let patch: Record<string, unknown> | undefined;
      let inserting = false;
      const filters: [string, unknown][] = [];
      const q = {
        select: () => q,
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return q;
        },
        insert: (value: Record<string, unknown>) => {
          patch = value;
          inserting = true;
          return q;
        },
        update: (value: Record<string, unknown>) => {
          patch = value;
          return q;
        },
        upsert: async (value: Record<string, unknown>) => {
          if (
            ![...mock.sessions.values()].some((s) => s["revision_key"] === value["revision_key"])
          ) {
            const id = crypto.randomUUID();
            mock.sessions.set(id, {
              id,
              state: { answers: [] },
              facts: [],
              quote_id: null,
              conversation_context: {},
              updated_at: new Date().toISOString(),
              ...value,
            });
          }
          return { error: null };
        },
        single: async () => {
          if (inserting) {
            const id = crypto.randomUUID();
            const row = {
              id,
              state: { answers: [] },
              facts: [],
              quote_id: null,
              conversation_context: {},
              updated_at: new Date().toISOString(),
              ...patch,
            };
            mock.sessions.set(id, row);
            return { data: { ...row }, error: null };
          }
          const row = [...mock.sessions.values()].find((s) =>
            filters.every(([k, v]) => s[k] === v),
          );
          return { data: row ? { ...row } : null, error: row ? null : { message: "missing" } };
        },
        then: (resolve: (value: unknown) => void) => {
          const row = [...mock.sessions.values()].find((s) =>
            filters.every(([k, v]) => s[k] === v),
          );
          if (row && patch) Object.assign(row, patch);
          return Promise.resolve(resolve({ data: row ? [{ ...row }] : [], error: null }));
        },
      };
      return q;
    },
    rpc: async (_name: string, args: { session_key: string; expected_updated: string }) => {
      const row = mock.sessions.get(args.session_key);
      if (!row || row["updated_at"] !== args.expected_updated)
        return { data: null, error: { message: "changed" } };
      let no = mock.quotes.get(args.session_key);
      if (!no) {
        no = `TEST-Q-${mock.quotes.size + 1}`;
        mock.quotes.set(args.session_key, no);
        row["quote_id"] = no;
      }
      return { data: no, error: null };
    },
  },
}));
import { assistantQuoteTurn } from "@/lib/assistant-quote.server";
function extraction(
  intent: string,
  answers: { step: string; value: unknown }[] = [],
  productReference = "",
) {
  mock.ask.mockResolvedValueOnce(
    JSON.stringify({
      intent,
      answers: answers.map((a) => ({ step: a.step, value: JSON.stringify(a.value) })),
      forget: [],
      clarification: "",
      productReference,
    }),
  );
}
beforeEach(() => {
  mock.sessions.clear();
  mock.quotes.clear();
  mock.ask.mockReset();
  vi.stubGlobal("crypto", webcrypto);
});
describe("persistent assistant session and quote revision rules", () => {
  it("keeps a completed quote immutable and deduplicates correction/PDF requests", async () => {
    extraction("quote");
    const first = await assistantQuoteTurn(undefined, "فاتورتي 50 ألف هات عرض");
    expect(first.result.step.id).toBe("night");
    extraction("quote", [{ step: "night", value: "50" }]);
    const ready = await assistantQuoteTurn(first.token, "متساوي");
    expect(ready.quoteNo).toBe("TEST-Q-1");
    const original = JSON.stringify(mock.sessions.get(first.token)?.["state"]);
    extraction("quote");
    const corrected = await assistantQuoteTurn(first.token, "لا، فاتورتي 70 ألف");
    expect(corrected.token).not.toBe(first.token);
    expect(corrected.quoteNo).toBe("TEST-Q-2");
    expect(JSON.stringify(mock.sessions.get(first.token)?.["state"])).toBe(original);
    const repeated = await assistantQuoteTurn(corrected.token, "PDF");
    expect(repeated.quoteNo).toBe(corrected.quoteNo);
    extraction("quote");
    const sameCorrection = await assistantQuoteTurn(first.token, "لا، فاتورتي 70 ألف");
    expect(sameCorrection.token).toBe(corrected.token);
    expect(mock.quotes.size).toBe(2);
  });
  it("preserves an early study request and product questions without losing quote facts", async () => {
    extraction("study");
    const first = await assistantQuoteTurn(undefined, "فاتورتي 50 ألف هات عرض ودراسة");
    expect(first.studyRequested).toBe(true);
    extraction("product", [], "سوليس 50");
    const product = await assistantQuoteTurn(first.token, "ما نطاق MPPT سوليس 50؟");
    expect(product.handled).toBe(false);
    expect(product.result.state).toEqual(first.result.state);
    expect(product.productReference).toBe("سوليس 50");
    extraction("quote", [{ step: "night", value: "50" }]);
    const ready = await assistantQuoteTurn(first.token, "متساوي");
    expect(ready.quoteNo).toBeTruthy();
    expect(ready.studyRequested).toBe(true);
    expect(mock.ask.mock.calls.at(-1)?.[0].instructions).toContain("سوليس 50");
    const revisionStudy = JSON.stringify(mock.sessions.get(first.token)?.["conversation_context"]);
    extraction("quote");
    const changed = await assistantQuoteTurn(first.token, "فاتورتي 70 ألف");
    expect(changed.token).not.toBe(first.token);
    expect(JSON.stringify(mock.sessions.get(first.token)?.["conversation_context"])).toBe(
      revisionStudy,
    );
    expect(changed.studyRequested).toBe(true);
  });
  it("handles a direct study request without re-extracting or losing the ready quote", async () => {
    extraction("quote", [{ step: "night", value: "50" }]);
    const ready = await assistantQuoteTurn(undefined, "فاتورتي 50 ألف متساوي نهار وليل هات عرض");
    expect(ready.quoteNo).toBeTruthy();
    const calls = mock.ask.mock.calls.length;
    const study = await assistantQuoteTurn(ready.token, "أريد الدراسة والمخطط");
    expect(study.studyRequested).toBe(true);
    expect(study.quoteNo).toBe(ready.quoteNo);
    expect(mock.ask.mock.calls.length).toBe(calls);
  });
});
