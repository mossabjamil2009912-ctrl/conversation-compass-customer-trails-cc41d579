// Prepare a bounded request only for the quote branch; leave all other bot services unchanged.
const session = $("Get Session").first().json || {};
const incoming = $("Parse Message").first().json || {};
let text = String(incoming.text || "")
  .trim()
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
if (text === "00") text = "back_step";
const step = String(session.step || "start");
let saved = { state: { answers: [] }, draft: {} };
try {
  if (String(session.pump_capacity || "").startsWith("CQ1:"))
    saved = JSON.parse(String(session.pump_capacity).slice(4));
} catch (e) {}
const entry =
  text === "quote_start" ||
  step === "menu_sys3" ||
  (["quote_menu", "main_menu"].includes(step) && text === "1");
const resume =
  String(session.pump_capacity || "").startsWith("CQ1:") &&
  ["qnext_ask", "rep_next", "buy_ask"].includes(step) &&
  !/^aq_|^buy_|^study_|^sld_/.test(text);
const use_customer_step = text !== "0" && (entry || step.startsWith("cq_") || resume);
if (entry && step !== "menu_sys3") saved = { state: { answers: [] }, draft: {} };
const normalizedInput = cqFlowInput(incoming, saved);
const input = step === "cq_name" || (entry && step !== "menu_sys3") ? "" : normalizedInput;
return [
  {
    json: {
      ...$input.first().json,
      use_customer_step,
      customer_flow_input: normalizedInput,
      customer_step_request: {
        phone: incoming.phone,
        state: saved.state,
        draft: saved.draft || {},
        input,
      },
    },
  },
];
