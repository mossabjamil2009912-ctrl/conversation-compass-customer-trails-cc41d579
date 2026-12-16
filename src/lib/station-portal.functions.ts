import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Token = z.string().max(100);
const Staff = z.object({ pw: z.string().max(200), systemId: z.string().uuid() });

export const issueStationPortal = createServerFn({ method: "POST" })
  .inputValidator((d) => Staff.parse(d))
  .handler(async ({ data }) => {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(data.pw, process.env["DASHBOARD_PASSWORD"]))
      throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: system, error } = await db
      .from("monitored_systems")
      .select("id,customer_phone,active")
      .eq("id", data.systemId)
      .maybeSingle();
    if (error || !system?.active) throw new Error("المحطة غير متاحة");
    const { randomBytes } = await import("node:crypto");
    const { portalHash } = await import("./station-portal.server");
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 864e5).toISOString();
    const { error: insertError } = await db.from("station_portal_links").insert({
      system_id: system.id,
      customer_phone: system.customer_phone,
      token_hash: portalHash(token),
      expires_at: expiresAt,
    });
    if (insertError) throw new Error("تعذر إنشاء الرابط");
    return { token, expiresAt };
  });

export const revokeStationPortals = createServerFn({ method: "POST" })
  .inputValidator((d) => Staff.parse(d))
  .handler(async ({ data }) => {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(data.pw, process.env["DASHBOARD_PASSWORD"]))
      throw new Error("كلمة المرور غير صحيحة");
    const { supabaseAdmin: db } = await import("./db.server");
    const { error } = await db
      .from("station_portal_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("system_id", data.systemId)
      .is("revoked_at", null);
    if (error) throw new Error("تعذر إلغاء الروابط");
    return { ok: true };
  });

export const readStationPortal = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: Token }).parse(d))
  .handler(async ({ data }) => {
    const { authorizedPortal } = await import("./station-portal.server");
    const { system } = await authorizedPortal(data.token);
    return {
      id: system.id,
      name: system.customer_name || system.station_id,
      brand: system.brand,
      expectedDaily: system.expected_daily_kwh == null ? null : Number(system.expected_daily_kwh),
    };
  });

export const requestStationService = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: Token,
        kind: z.enum(["maintenance", "cleaning"]),
        notes: z.string().trim().max(1000),
        requestId: z.string().uuid(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { authorizedPortal } = await import("./station-portal.server");
    const { db, system } = await authorizedPortal(data.token);
    const issue = data.kind === "cleaning" ? "تنظيف ألواح" : "زيارة صيانة";
    // Ignore duplicates only when the saved row belongs to this station and caller.
    const { data: existing, error: readError } = await db
      .from("support_tickets")
      .select("ticket_no,phone,device")
      .eq("id", data.requestId)
      .maybeSingle();
    if (readError) throw new Error("تعذر التحقق من الطلب");
    if (existing) {
      if (existing.phone !== system.customer_phone || existing.device !== system.id)
        throw new Error("غير مصرح");
      return { ticketNo: existing.ticket_no };
    }
    const { data: ticket, error } = await db
      .from("support_tickets")
      .insert({
        id: data.requestId,
        phone: system.customer_phone,
        name: system.customer_name || system.station_id,
        device: system.id,
        issue_type: issue,
        description: `بوابة العميل · ${system.customer_name || system.station_id} · ${system.station_id}\n${data.notes}`,
        status: "open",
      })
      .select("ticket_no")
      .single();
    if (error || !ticket) throw new Error("تعذر حفظ الطلب؛ حاول مرة أخرى");
    return { ticketNo: ticket.ticket_no };
  });
