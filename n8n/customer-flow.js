// Shared transport helpers, embedded by sync-customer-bot.mjs. No secrets or calculations.
function cqFlowInput(incoming, saved) {
  if (!incoming.flow_response) return String(incoming.text || "");
  try {
    var raw = String(incoming.flow_response);
    if (raw.length > 8000) throw new Error("Oversized flow reply");
    var reply = JSON.parse(raw);
    var flow = saved.flow;
    if (!flow || reply.flow_token !== flow.token || flow.phone !== incoming.phone ||
        Date.now() > flow.expires || !Array.isArray(flow.fields)) throw new Error("Expired flow reply");
    var parts = flow.fields.map(function (f, i) {
      var value = reply["v" + i];
      if (value == null || value === "") {
        if (f.optional) return f.id === "periods" ? "" : "0";
        throw new Error("Required flow field");
      }
      if (typeof value !== "string" && typeof value !== "number") throw new Error("Invalid value");
      var text = String(value).trim().replace(/[٠-٩]/g, function(d) { return String(d.charCodeAt(0)-0x660); })
        .replace(/[۰-۹]/g, function(d) { return String(d.charCodeAt(0)-0x6f0); }).replace(/٫/g, ".");
      if (text.length > 1000 || (f.id !== "periods" && f.id !== "name" && !Number.isFinite(Number(text))))
        throw new Error("Invalid field value");
      return text;
    });
    return parts.join(",");
  } catch (e) { return "__invalid_flow__"; }
}
function cqFlowPayload(step, phone, messageId, flowId, currentPayload) {
  var fields = step.fields || [];
  if (!/^[0-9]+$/.test(String(flowId || "")) || !messageId || !fields.length || fields.length > 6)
    return { payload: currentPayload, flow: null };
  var kind = fields[0].id === "name" ? "TEXT" : fields.some(function(f) { return f.id === "periods"; }) ? "PERIOD" : "NUMBER";
  var data = { heading: step.title, description: step.description || "أدخل القيم ثم اضغط تأكيد وإرسال." };
  fields.forEach(function(f, i) {
    data["label" + i] = f.label.slice(0, 20);
    data["caption" + i] = f.label;
    data["required" + i] = !f.optional;
    data["initial" + i] = f.value == null ? "" : String(f.value);
  });
  var token = "CQF:" + messageId + ":" + step.id;
  return {
    flow: { token: token, phone: phone, fields: fields, expires: Date.now() + 3600000 },
    payload: {
      messaging_product: "whatsapp", recipient_type: "individual", to: phone, type: "interactive",
      interactive: {
        type: "flow", body: { text: [step.title, step.description, "00 — → رجوع"].filter(Boolean).join("\n\n").slice(0, 1024) },
        action: { name: "flow", parameters: {
          flow_message_version: "3", flow_id: String(flowId), flow_token: token,
          flow_cta: "إدخال البيانات", flow_action: "navigate",
          flow_action_payload: { screen: kind + "_" + fields.length, data: data }
        } }
      }
    }
  };
}