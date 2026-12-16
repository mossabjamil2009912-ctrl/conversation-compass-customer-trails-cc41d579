import { normalizeYemeniPhone } from "./study-sms";
import { studyDue } from "./assistant-quote-flow";
type Db = (typeof import("./db.server"))["supabaseAdmin"];
export async function studyBotAction(
  db: Db,
  input: {
    action: "receive" | "ready" | "accepted" | "failed";
    code: string;
    phone: string;
    inboundId: string;
    providerId?: string | undefined;
    error?: string | undefined;
  },
  now = Date.now(),
) {
  const phone = normalizeYemeniPhone(input.phone);
  if (!phone) throw new Error("رقم غير صالح");
  const found = await db
    .from("assistant_study_requests")
    .select("*")
    .eq("code", input.code)
    .single();
  if (found.error || !found.data)
    return {
      kind: "missing",
      text: "رمز الدراسة غير صحيح أو لم يعد متاحاً؛ راجع الرمز في التطبيق.",
    };
  let row = found.data;
  if (row.recipient && row.recipient !== phone)
    return { kind: "missing", text: "هذا الرمز مرتبط بمحادثة أخرى؛ اطلب رمزاً خاصاً بمنظومتك." };
  if (input.action === "receive") {
    if (!row.recipient) {
      const claimed = await db
        .from("assistant_study_requests")
        .update({
          recipient: phone,
          inbound_id: input.inboundId,
          send_after: studyDue(now),
          status: "queued",
        })
        .eq("code", input.code)
        .is("recipient", null)
        .select("*");
      if (claimed.error) throw claimed.error;
      if (!claimed.data.length) throw new Error("أعد المحاولة بعد لحظات");
      row = claimed.data[0]!;
    }
    if (["accepted", "sending"].includes(row.status))
      return {
        kind: "already",
        text: "طلب الدراسة مسجل؛ لا حاجة لإعادة الرمز.",
        status: row.status,
      };
    return {
      kind: "queued",
      code: row.code,
      phone,
      inboundId: row.inbound_id,
      waitSeconds: Math.max(1, Math.ceil((Date.parse(row.send_after!) - now) / 1000)),
      text: "تم استلام رمز منظومتك لدى ACTES. يجري تجهيز ملف الدراسة والمخطط آلياً من عرض السعر، وسنرسله بعد خمس دقائق. المراجعة الميدانية تُنسق مع الفريق عند الحاجة.",
    };
  }
  if (row.recipient !== phone || row.inbound_id !== input.inboundId)
    throw new Error("طلب غير صالح");
  if (input.action === "accepted") {
    if (!input.providerId) throw new Error("معرف الإرسال مطلوب");
    const saved = await db
      .from("assistant_study_requests")
      .update({ status: "accepted", provider_id: input.providerId, error: null })
      .eq("code", row.code)
      .eq("status", "sending");
    if (saved.error) throw saved.error;
    return { kind: "accepted" };
  }
  if (input.action === "failed") {
    const saved = await db
      .from("assistant_study_requests")
      .update({ status: "failed", error: input.error ?? "Send failed" })
      .eq("code", row.code)
      .eq("status", "sending");
    if (saved.error) throw saved.error;
    return { kind: "failed" };
  }
  if (row.status !== "queued") return { kind: "already", status: row.status };
  if (!row.ready || now < Date.parse(row.send_after!))
    return {
      kind: "waiting",
      waitSeconds: Math.max(30, Math.ceil((Date.parse(row.send_after!) - now) / 1000)),
    };
  const signed = await db.storage.from("study-files").createSignedUrl(row.storage_path, 600);
  if (signed.error) throw signed.error;
  const claimed = await db
    .from("assistant_study_requests")
    .update({ status: "sending" })
    .eq("code", row.code)
    .eq("status", "queued")
    .select("code");
  if (claimed.error) throw claimed.error;
  if (!claimed.data.length) return { kind: "already" };
  return {
    kind: "document",
    code: row.code,
    phone,
    inboundId: row.inbound_id,
    document: {
      link: signed.data.signedUrl,
      filename: `ACTES-${row.code}.pdf`,
      caption:
        "ملف الدراسة والمخطط — ACTES. دراسة تقديرية آلية من بيانات عرض السعر؛ راجع افتراضات الموقع داخل التقرير.",
    },
  };
}
