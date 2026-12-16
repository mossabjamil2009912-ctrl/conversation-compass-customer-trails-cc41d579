import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { studyWhatsAppLink } from "./assistant-quote-flow";
export const prepareAssistantStudy = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("./db.server");
    const session = await db
      .from("assistant_quote_sessions")
      .select("quote_id")
      .eq("id", data.token)
      .single();
    if (session.error || !session.data.quote_id) throw new Error("أكمل عرض السعر أولاً");
    let row = await db
      .from("assistant_study_requests")
      .select("code,storage_path,ready")
      .eq("session_id", data.token)
      .maybeSingle();
    if (row.error) throw row.error;
    if (!row.data) {
      const code =
        "ACT-" +
        Array.from(
          crypto.getRandomValues(new Uint8Array(10)),
          (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 31],
        ).join("");
      const inserted = await db
        .from("assistant_study_requests")
        .upsert(
          { code, session_id: data.token, storage_path: `assistant/${code}/system.pdf` },
          { onConflict: "session_id", ignoreDuplicates: true },
        );
      if (inserted.error) throw inserted.error;
      row = await db
        .from("assistant_study_requests")
        .select("code,storage_path,ready")
        .eq("session_id", data.token)
        .single();
    }
    if (row.error || !row.data) throw new Error("تعذر إنشاء رمز الدراسة");
    const slot = await db.storage
      .from("study-files")
      .createSignedUploadUrl(row.data.storage_path, { upsert: true });
    if (slot.error) throw slot.error;
    return {
      code: row.data.code,
      path: row.data.storage_path,
      uploadToken: slot.data.token,
      link: studyWhatsAppLink(row.data.code),
    };
  });
export const finishAssistantStudy = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ token: z.string().uuid(), code: z.string().regex(/^ACT-[A-Z2-9]{10}$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("./db.server");
    const row = await db
      .from("assistant_study_requests")
      .select("storage_path")
      .eq("session_id", data.token)
      .eq("code", data.code)
      .single();
    if (row.error) throw new Error("طلب غير صالح");
    const file = await db.storage.from("study-files").download(row.data.storage_path);
    if (file.error || !file.data) throw new Error("لم يكتمل رفع الملف؛ حاول مجدداً");
    const { isReadyPdf } = await import("./study-sms");
    if (
      file.data.size > 15 * 1024 * 1024 ||
      !isReadyPdf(new Uint8Array(await file.data.arrayBuffer()))
    )
      throw new Error("ملف الدراسة غير صالح");
    const saved = await db
      .from("assistant_study_requests")
      .update({ ready: true })
      .eq("code", data.code)
      .eq("session_id", data.token);
    if (saved.error) throw saved.error;
    const config = await db
      .from("app_settings")
      .select("value")
      .eq("key", "assistant_study_whatsapp_enabled")
      .maybeSingle();
    if (config.error) throw config.error;
    return {
      code: data.code,
      link: studyWhatsAppLink(data.code),
      automaticDelivery: config.data?.value === 1,
    };
  });
