const GATEWAY_URL = "https://connector-gateway.lovable.dev/n8n";

/** Uses only the linked workspace connection; callers must verify app access first. */
export async function n8nFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!path.startsWith("/webhook/")) throw new Error("Unsupported n8n path");
  const projectKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["N8N_API_KEY"];
  if (!projectKey || !connectionKey) throw new Error("لم يكتمل اتصال n8n");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${projectKey}`);
  headers.set("X-Connection-Api-Key", connectionKey);
  const response = await fetch(`${GATEWAY_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.clone().text();
    console.error(`n8n request failed [${response.status}]: ${body}`);
  }
  return response;
}
