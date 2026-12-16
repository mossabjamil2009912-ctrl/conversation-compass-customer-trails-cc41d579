import { createHmac, timingSafeEqual } from "node:crypto";

const sig = (phone: string, secret: string) =>
  createHmac("sha256", secret).update(`customer:${phone}`).digest("base64url").slice(0, 22);

export function makeCustomerToken(phone: string, secret: string | undefined): string {
  if (!secret) throw new Error("missing secret");
  const canonical = phone.replace(/^\+/, "");
  if (!/^\d{9,15}$/.test(canonical)) throw new Error("invalid phone");
  return `${canonical}.${sig(canonical, secret)}`;
}

export function readCustomerToken(token: string, secret: string | undefined): string | null {
  if (!secret) return null;
  const [phone, s] = token.split(".");
  if (!phone || !s || !/^\+?\d{9,15}$/.test(phone)) return null;
  const a = Buffer.from(s),
    b = Buffer.from(sig(phone, secret));
  return a.length === b.length && timingSafeEqual(a, b) ? phone.replace(/^\+/, "") : null;
}

export function validCustomerSettingsPassword(
  password: string,
  expected: string | undefined,
): boolean {
  if (!expected) return false;
  const a = Buffer.from(password),
    b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signed quote answers, tied to the existing customer token and valid for one day. */
export function makeCustomerQuoteState(phone: string, state: unknown, secret: string | undefined) {
  if (!secret) throw new Error("missing secret");
  const body = Buffer.from(
    JSON.stringify({ phone: phone.replace(/^\+/, ""), state, expires: Date.now() + 86400000 }),
  ).toString("base64url");
  return (
    body +
    "." +
    createHmac("sha256", secret)
      .update("quote:" + body)
      .digest("base64url")
  );
}
export function readCustomerQuoteState(
  phone: string,
  token: string,
  secret: string | undefined,
): unknown {
  if (!secret || token.length > 24000) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const a = Buffer.from(signature),
    b = Buffer.from(
      createHmac("sha256", secret)
        .update("quote:" + body)
        .digest("base64url"),
    );
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return String(parsed.phone).replace(/^\+/, "") === phone.replace(/^\+/, "") &&
      parsed.expires > Date.now()
      ? parsed.state
      : null;
  } catch {
    return null;
  }
}
