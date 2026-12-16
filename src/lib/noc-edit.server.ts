import { createHash, timingSafeEqual } from "node:crypto";
import { useSession, setResponseHeader } from "@tanstack/react-start/server";

export function nocPasswordMatches(input: string, expected: string | undefined) {
  if (!expected) return false;
  return timingSafeEqual(createHash("sha256").update(input).digest(), createHash("sha256").update(expected).digest());
}
function config() {
  const password = process.env["NOC_EDIT_SESSION_SECRET"];
  if (!password) throw new Error("تعذر تهيئة حماية التعديل");
  return { password, name: "noc-edit", maxAge: 3600, cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" } };
}
export async function nocEditSession() {
  setResponseHeader("Cache-Control", "no-store");
  return useSession<{ enabled?: boolean; expiresAt?: number; attempts?: number; retryAt?: number }>(config());
}
export function nocEditingAllowed(data: { enabled?: boolean; expiresAt?: number }, now = Date.now()) {
  return data.enabled === true && typeof data.expiresAt === "number" && data.expiresAt > now;
}
export async function requireNocEditor() {
  const session = await nocEditSession();
  if (!nocEditingAllowed(session.data)) throw new Error("فعّل مسؤول التعديل من الإعدادات أولاً");
}
