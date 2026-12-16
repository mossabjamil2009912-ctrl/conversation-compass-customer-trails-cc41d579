import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const adapter = readFileSync("n8n/customer-step-adapter.js", "utf8");
const prepare = readFileSync("n8n/customer-step-prepare.js", "utf8");
const flowHelpers = readFileSync("n8n/customer-flow.js", "utf8");
function run(session: Record<string, unknown>, text: string, api: unknown) {
  return new Function(
    "session",
    "text",
    "api",
    `${flowHelpers};var pump_capacity=session.pump_capacity||'',step=session.step||'welcome_services',phone='967700000000',message_id='test',phone_number_id='test',now='test',customer_name=session.customer_name||'',quote_number='',menu_choice='',system_type='',phase_type='',peak_load='',quote_items=[],project_type='';function $(name){return {first:function(){if(!api)throw new Error('failed');return {json:api}}}}function packQuoteContext(){return 'test-context'}${adapter};return null;`,
  )(session, text, api)?.[0]?.json;
}
const initial = {
  step: { id: "system", options: [], terminal: false },
  state: { answers: [] },
  draft: {},
  wa_payload: { type: "text", text: { body: "اختر نوع النظام:" } },
  lines: [],
  selectedAction: "",
};
const result = {
  ...initial,
  step: { id: "result", terminal: true, options: [{ id: "sld", label: "مخطط SLD" }] },
  state: { answers: [{ step: "system", value: "com" }] },
  type: "com",
  daily: 100,
  lines: [
    {
      key: "INV_SOLIS_50K_3P_HV",
      name: "سوليس",
      qty: 2,
      price: 4100,
      specs: ["50 كيلو"],
      unit: "حبة",
    },
  ],
  customer_url: "https://example.test/customer?signed",
  selectedAction: "quote",
};
describe("n8n shared customer adapter", () => {
  it("opens the API-driven system menu and saves per-phone state", () => {
    const out = run({}, "quote_start", initial);
    expect(out.step).toBe("cq_step");
    expect(JSON.parse(out.pump_capacity.slice(4)).state).toEqual(initial.state);
    expect(out.wa_payload.to).toBe("967700000000");
  });
  it("does not intercept other bot services", () => {
    expect(run({ step: "sup_device" }, "1", initial)).toBeUndefined();
  });
  it("keeps answers after an API failure instead of reverting to legacy choices", () => {
    const saved = { state: result.state, draft: {} };
    const out = run(
      { step: "cq_step", pump_capacity: "CQ1:" + JSON.stringify(saved) },
      "cq:night:50",
      null,
    );
    expect(JSON.parse(out.pump_capacity.slice(4))).toEqual(saved);
    expect(out.send_quote_file).toBe(false);
  });
  it("uses exact API quantities and prices in the existing PDF chain", () => {
    const out = run({ step: "cq_result", customer_name: "عميل تجريبي" }, "cq:result:quote", result);
    expect(out.send_quote_file).toBe(true);
    expect(out.item_quote).toBe(true);
    expect(out.canonical_quote.items[0]).toMatchObject({
      key: "INV_SOLIS_50K_3P_HV",
      qty: 2,
      price: 4100,
      total: 8200,
    });
    expect(out.grand_total).toBe(8200);
    expect(out.project_type).toContain("|QS=");
  });
  it("asks the customer name before issuing a PDF", () => {
    const out = run({ step: "cq_result" }, "cq:result:quote", result);
    expect(out.step).toBe("cq_name");
    expect(out.send_quote_file).toBe(false);
  });
  it("resumes the same completed customer result for reports without a second sizing flow", () => {
    const out = run({ step: "cq_result" }, "cq:result:sld", { ...result, selectedAction: "sld" });
    expect(out.wa_payload.text.body).toContain(result.customer_url);
    expect(out.send_quote_file).toBe(false);
  });
  it("prepares only quote requests and never stores the secret", () => {
    const runPrep = new Function(
      "savedSession",
      "message",
      `${flowHelpers};function $(n){return {first:()=>({json:n==='Get Session'?savedSession:message})}}const $input={first:()=>({json:{}})};${prepare}`,
    );
    expect(runPrep({ step: "sup_device" }, { text: "1" })[0].json.use_customer_step).toBe(false);
    expect(
      runPrep({ step: "welcome_services" }, { text: "quote_start", phone: "967700000000" })[0].json
        .customer_step_request.state,
    ).toEqual({ answers: [] });
    expect(prepare).not.toContain("SUP_TICKET_SECRET");
    expect(adapter).not.toContain("httpRequest");
  });
});
