// Apply only the shared quote adapter and nodes; preserve the rest of the workflow verbatim.
// Pass a workflow file (defaults to the sanitized repo copy); never supply credentials here.
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const path = process.argv[2] || "n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json";
const workflow = JSON.parse(readFileSync(path, "utf8"));
const flowHelpers = readFileSync("n8n/customer-flow.js", "utf8");
const parse = workflow.nodes.find((n) => n.name === "Parse Message");
if (!parse) throw new Error("Missing Parse Message");
if (!parse.parameters.jsCode.includes("let flow_response = ''")) {
  const original = parse.parameters.jsCode;
  parse.parameters.jsCode = original.replace("let text = '';", "let text = '';\nlet flow_response = '';")
    .replace("if (it.button_reply) {", "if (it.nfm_reply) {\n        flow_response = String(it.nfm_reply.response_json || '');\n        text = '__flow_reply__';\n      } else if (it.button_reply) {")
    .replace("{ phone, text, phone_number_id,", "{ phone, text, flow_response, phone_number_id,");
  if (!parse.parameters.jsCode.includes("flow_response, phone_number_id")) throw new Error("Unexpected Parse Message format");
}
const state = workflow.nodes.find((n) => n.name === "State Machine");
if (!state) throw new Error("Missing State Machine");
const marker = "var __supSkipKb = false, __supFixed = false, __supAi = null;";
let code = state.parameters.jsCode.replace(
  /\/\/ ACTES_SHARED_CUSTOMER_FLOW:[\s\S]*?\/\/ END ACTES_SHARED_CUSTOMER_FLOW\n?/,
  "",
);
if (!code.includes(marker)) throw new Error("Missing dispatcher insertion point");
state.parameters.jsCode = code.replace(
  marker,
  readFileSync("n8n/customer-step-adapter.js", "utf8").replace(
    "// Only transport and session persistence live here.", flowHelpers + "\n// Only transport and session persistence live here.") + "\n" + marker,
);
const add = (node) => {
  const found = workflow.nodes.find((n) => n.name === node.name);
  if (found) {
    found.parameters = node.parameters;
  } else workflow.nodes.push({ id: randomUUID(), ...node });
};
const [x, y] = state.position;
add({
  name: "Prepare Customer Step",
  type: "n8n-nodes-base.code",
  typeVersion: 2,
  position: [x - 660, y],
  parameters: { jsCode: flowHelpers + "\n" + readFileSync("n8n/customer-step-prepare.js", "utf8") },
});
add({
  name: "Use Customer Step?",
  type: "n8n-nodes-base.if",
  typeVersion: 2.2,
  position: [x - 440, y],
  parameters: {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [
        {
          id: "customer-quote-branch",
          leftValue: "={{ $json.use_customer_step }}",
          rightValue: "",
          operator: { type: "boolean", operation: "true", singleValue: true },
        },
      ],
      combinator: "and",
    },
    options: {},
  },
});
add({
  name: "Customer Step API",
  type: "n8n-nodes-base.httpRequest",
  typeVersion: 4.2,
  position: [x - 220, y - 120],
  parameters: {
    method: "POST",
    url: "https://conversation-compass-customer-trails.lovable.app/api/public/bot-step",
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    sendBody: true,
    specifyBody: "json",
    jsonBody: "={{ JSON.stringify($json.customer_step_request) }}",
    options: { timeout: 15000 },
  },
  continueOnFail: true,
  notes:
    "Select an encrypted Header Auth credential: Name x-bot-secret, Value equal to BOT_INGEST_SECRET saved in Lovable. Do not paste the key into workflow code.",
});
const edge = (name) => ({ node: name, type: "main", index: 0 });
workflow.connections["Bot Paused Gate"] = { main: [[edge("Prepare Customer Step")]] };
workflow.connections["Prepare Customer Step"] = { main: [[edge("Use Customer Step?")]] };
workflow.connections["Use Customer Step?"] = {
  main: [[edge("Customer Step API")], [edge("State Machine")]],
};
workflow.connections["Customer Step API"] = { main: [[edge("State Machine")]] };
writeFileSync(path, JSON.stringify(workflow, null, 2) + "\n");
