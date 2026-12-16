import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const helpers = readFileSync("n8n/customer-flow.js", "utf8");
const { cqFlowInput, cqFlowPayload } = new Function(helpers + ";return {cqFlowInput,cqFlowPayload}")();
const phone = "967700000000";
const step = { id: "value", title: "الاستهلاك اليومي", fields: [{ id: "value", label: "الاستهلاك" }] };
function opened(s = step) { return cqFlowPayload(s, phone, "message-1", "123456", { type: "text" }); }
function submitted(flow: unknown, values: object, from = phone) {
  return cqFlowInput({ phone: from, flow_response: JSON.stringify(values) }, { flow });
}
describe("WhatsApp input forms", () => {
  it("opens a form only for writing steps, using the engine labels", () => {
    const out = opened();
    expect(out.payload.interactive.type).toBe("flow");
    expect(out.payload.interactive.action.parameters.flow_action_payload).toMatchObject({ screen: "NUMBER_1", data: { heading: step.title, label0: "الاستهلاك" } });
    expect(cqFlowPayload({ ...step, fields: [] }, phone, "m", "123", { type: "text" }).payload.type).toBe("text");
  });
  it("keeps normal text working until the published Flow is configured", () => {
    expect(cqFlowPayload(step, phone, "m", "", { type: "text" }).flow).toBeNull();
    expect(cqFlowInput({ text: "90" }, {})).toBe("90");
  });
  it("passes submitted Arabic decimal values to the same quote engine", () => {
    const out = opened();
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: "٩٠٫٥" })).toBe("90.5");
  });
  it("rejects old forms, different phones and expired submissions", () => {
    const out = opened();
    expect(submitted(out.flow, { flow_token: "old", v0: "90" })).toBe("__invalid_flow__");
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: "90" }, "967711111111")).toBe("__invalid_flow__");
    expect(submitted({ ...out.flow, expires: 0 }, { flow_token: out.flow.token, v0: "90" })).toBe("__invalid_flow__");
  });
  it("preserves field order, optional blanks and extra period text", () => {
    const fields = [{ id: "from", label: "من" }, { id: "to", label: "إلى" }, { id: "periods", label: "فترات إضافية", optional: true }];
    const out = opened({ ...step, fields });
    expect(out.payload.interactive.action.parameters.flow_action_payload.screen).toBe("PERIOD_3");
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: "8", v1: "10", v2: "12-14,16-18" })).toBe("8,10,12-14,16-18");
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: "8", v1: "10", v2: "" })).toBe("8,10,");
  });
  it("rejects malformed and missing required values", () => {
    const out = opened();
    expect(submitted(out.flow, { flow_token: out.flow.token })).toBe("__invalid_flow__");
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: {} })).toBe("__invalid_flow__");
  });
  it("includes a text form for the customer name", () => {
    const out = opened({ id: "name", title: "الاسم", fields: [{ id: "name", label: "اسمك" }] });
    expect(out.payload.interactive.action.parameters.flow_action_payload.screen).toBe("TEXT_1");
    expect(submitted(out.flow, { flow_token: out.flow.token, v0: "أحمد" })).toBe("أحمد");
  });
  it("the generated Flow covers every supported input layout", () => {
    const file = JSON.parse(readFileSync("n8n/customer-input-flow.json", "utf8"));
    expect(file.screens.map((s: { id: string }) => s.id)).toEqual(["NUMBER_1", "NUMBER_2", "NUMBER_3", "NUMBER_4", "NUMBER_5", "NUMBER_6", "PERIOD_3", "PERIOD_4", "TEXT_1"]);
  });
});