// Generate a presentation-only Flow. Labels and validation rules come from the live quote engine.
import { writeFileSync } from "node:fs";
const screens = [];
for (const kind of ["NUMBER", "PERIOD", "TEXT"]) {
  for (let count = 1; count <= 6; count++) {
    if (kind === "TEXT" && count !== 1) continue;
    if (kind === "PERIOD" && ![3, 4].includes(count)) continue;
    const data = {
      heading: { type: "string", __example__: "الاستهلاك" },
      description: { type: "string", __example__: "أدخل البيانات المطلوبة" },
    };
    const inputs = [];
    const payload = {};
    for (let i = 0; i < count; i++) {
      data[`label${i}`] = { type: "string", __example__: "القيمة" };
      data[`caption${i}`] = { type: "string", __example__: "القيمة المطلوبة" };
      data[`required${i}`] = { type: "boolean", __example__: true };
      data[`initial${i}`] = { type: "string", __example__: "" };
      inputs.push({ type: "TextBody", text: `\${data.caption${i}}` });
      inputs.push({
        type: "TextInput", name: `v${i}`, label: `\${data.label${i}}`,
        "input-type": kind === "TEXT" || (kind === "PERIOD" && i === count - 1) ? "text" : "number",
        required: `\${data.required${i}}`, "init-value": `\${data.initial${i}}`,
      });
      payload[`v${i}`] = `\${form.v${i}}`;
    }
    screens.push({
      id: `${kind}_${count}`, title: "إدخال البيانات", terminal: true, success: true, data,
      layout: { type: "SingleColumnLayout", children: [{ type: "Form", name: "entry", children: [
        { type: "TextHeading", text: "${data.heading}" },
        { type: "TextBody", text: "${data.description}" }, ...inputs,
        { type: "Footer", label: "تأكيد وإرسال", "on-click-action": { name: "complete", payload } },
      ] }] },
    });
  }
}
writeFileSync("n8n/customer-input-flow.json", JSON.stringify({ version: "7.3", screens }, null, 2) + "\n");