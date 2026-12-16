// Prepare only; never publish an active workflow before the app endpoint is published and verified.
// Read a freshly downloaded workflow into /tmp; keep credentials and downloaded payloads out of the repo.
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const [input, output] = process.argv.slice(2);
if (!input || !output || !output.startsWith("/tmp/"))
  throw new Error("Supply current workflow and /tmp output paths");
const w = JSON.parse(readFileSync(input, "utf8"));
const api = w.nodes.find((n) => n.name === "Customer Step API"),
  sender = w.nodes.find((n) => n.name === "Send Reply"),
  parse = w.nodes.find((n) => n.name === "Parse Message");
if (!api?.credentials || !sender?.credentials || !parse)
  throw new Error("Existing authenticated customer API and sender required");
const endpoint =
  "https://conversation-compass-customer-trails.lovable.app/api/public/assistant-study";
const edge = (node) => ({ node, type: "main", index: 0 });
const add = (name, type, parameters, extra = {}) => {
  if (w.nodes.some((n) => n.name === name)) throw new Error("Branch already exists");
  w.nodes.push({
    id: randomUUID(),
    name,
    type,
    typeVersion: type.endsWith(".if")
      ? 2.2
      : type.endsWith(".code")
        ? 2
        : type.endsWith(".wait")
          ? 1.1
          : 4.2,
    position: [parse.position[0] + 300, parse.position[1] - 500],
    parameters,
    ...extra,
  });
};
const condition = (value, expression) => ({
  conditions: {
    options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
    conditions: [
      {
        id: randomUUID(),
        leftValue: expression,
        rightValue: value,
        operator: { type: "string", operation: "equals" },
      },
    ],
    combinator: "and",
  },
  options: {},
});
const req = (body) => ({
  ...api.parameters,
  url: endpoint,
  jsonBody: body,
  options: { timeout: 15000 },
});
const send = (payload) => ({
  ...sender.parameters,
  url: String(sender.parameters.url).replaceAll('$("State Machine")', '$("Parse Message")'),
  jsonBody: payload,
});
const source = '$("Parse Message").first().json';
const code = `(${source}.text.match(/ACT-[A-Z2-9]{10}/i)||[])[0]?.toUpperCase()`;
const identity = `code:${code},phone:${source}.phone,inboundId:${source}.message_id`;
const original = w.connections["Parse Message"];
if (!original) throw new Error("Missing original Parse Message connections");
add(
  "Assistant Study Code?",
  "n8n-nodes-base.if",
  condition("study", `={{ /ACT-[A-Z2-9]{10}/i.test($json.text || '') ? 'study' : '' }}`),
);
add(
  "Assistant Study Receive",
  "n8n-nodes-base.httpRequest",
  req(`={{ JSON.stringify({action:'receive',${identity}}) }}`),
  { credentials: api.credentials },
);
add(
  "Assistant Study Acknowledge",
  "n8n-nodes-base.httpRequest",
  send(
    `={{ JSON.stringify({messaging_product:'whatsapp',to:${source}.phone,type:'text',text:{body:$json.text || 'تم تسجيل طلبك لدى ACTES.'}}) }}`,
  ),
  { credentials: sender.credentials },
);
add(
  "Assistant Study Queued?",
  "n8n-nodes-base.if",
  condition("queued", '={{ $("Assistant Study Receive").first().json.kind }}'),
);
add(
  "Assistant Study Wait",
  "n8n-nodes-base.wait",
  {
    resume: "timeInterval",
    amount: '={{ $("Assistant Study Receive").first().json.waitSeconds }}',
    unit: "seconds",
  },
  { webhookId: randomUUID() },
);
add(
  "Assistant Study Ready",
  "n8n-nodes-base.httpRequest",
  req(`={{ JSON.stringify({action:'ready',${identity}}) }}`),
  { credentials: api.credentials },
);
add("Assistant Study Document?", "n8n-nodes-base.if", condition("document", "={{ $json.kind }}"));
add(
  "Assistant Study Send PDF",
  "n8n-nodes-base.httpRequest",
  send(
    `={{ JSON.stringify({messaging_product:'whatsapp',to:${source}.phone,type:'document',document:$json.document}) }}`,
  ),
  { credentials: sender.credentials },
);
add(
  "Assistant Study Accepted",
  "n8n-nodes-base.httpRequest",
  req(`={{ JSON.stringify({action:'accepted',${identity},providerId:$json.messages?.[0]?.id}) }}`),
  { credentials: api.credentials },
);
w.connections["Parse Message"] = { main: [[edge("Assistant Study Code?")]] };
w.connections["Assistant Study Code?"] = {
  main: [[edge("Assistant Study Receive")], original.main[0]],
};
w.connections["Assistant Study Receive"] = { main: [[edge("Assistant Study Acknowledge")]] };
w.connections["Assistant Study Acknowledge"] = { main: [[edge("Assistant Study Queued?")]] };
w.connections["Assistant Study Queued?"] = { main: [[edge("Assistant Study Wait")], []] };
w.connections["Assistant Study Wait"] = { main: [[edge("Assistant Study Ready")]] };
w.connections["Assistant Study Ready"] = { main: [[edge("Assistant Study Document?")]] };
w.connections["Assistant Study Document?"] = { main: [[edge("Assistant Study Send PDF")], []] };
w.connections["Assistant Study Send PDF"] = { main: [[edge("Assistant Study Accepted")]] };
// HTTP success records acceptance, never claims delivered/read. Ambiguous sends stay 'sending' for operator review.
const body = { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings };
writeFileSync(output, JSON.stringify(body));
console.log(
  "Prepared study code branch with existing credentials; no workflow was modified or activated.",
);
