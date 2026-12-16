import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getNocEditAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { nocEditSession, nocEditingAllowed } = await import("./noc-edit.server");
  const session = await nocEditSession();
  return { enabled: nocEditingAllowed(session.data) };
});
export const unlockNocEditing = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ password: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data }) => {
    const { nocEditSession, nocPasswordMatches } = await import("./noc-edit.server");
    const session = await nocEditSession();
    const now = Date.now();
    if ((session.data.retryAt ?? 0) > now) return { ok: false, message: "محاولات كثيرة؛ انتظر دقيقة ثم أعد المحاولة" };
    if (!nocPasswordMatches(data.password, process.env["NOC_EDIT_PASSWORD"])) {
      const attempts = (session.data.attempts ?? 0) + 1;
      await session.update({ enabled: false, attempts: attempts >= 5 ? 0 : attempts, retryAt: attempts >= 5 ? now + 60_000 : 0 });
      return { ok: false, message: "رمز التعديل غير صحيح" };
    }
    await session.update({ enabled: true, expiresAt: now + 3600_000, attempts: 0, retryAt: 0 });
    return { ok: true, message: "تم تفعيل مسؤول التعديل على هذا الجهاز" };
  });
export const lockNocEditing = createServerFn({ method: "POST" }).handler(async () => {
  const { nocEditSession } = await import("./noc-edit.server");
  const session = await nocEditSession();
  await session.clear();
  return { ok: true };
});
export const renameNocStation = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(120) }).parse(input))
  .handler(async ({ data }) => {
    const { requireNocEditor } = await import("./noc-edit.server");
    await requireNocEditor();
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: saved, error } = await db.from("monitored_systems").update({ customer_name: data.name }).eq("id", data.id).select("id").maybeSingle();
    if (error || !saved) throw new Error("تعذر تغيير اسم المحطة");
    return { ok: true };
  });
