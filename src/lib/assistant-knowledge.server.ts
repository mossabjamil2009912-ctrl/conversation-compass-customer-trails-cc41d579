import { SYS_PICK, isSoon } from "./quote-systems";
import { sectionLabels, serviceAreas } from "./crm-sections";
import { validCustomerSettingsPassword } from "./customer-link.server";
import { quoteSession } from "./quote-access.server";
import { storedPhone } from "./support-channel";
import {
  hasTelemetryMeasurement,
  isCriticalAlert,
  isLoadSupplied,
  OFFLINE_HOURS,
  stationState,
} from "./telemetry/alerts";

export type AssistantAccess = { admin: boolean; phone: string | null; teamId: string | null };

/** Caller text, claimed roles and typed phones are never authorization. */
export async function assistantAccess(request: Request): Promise<AssistantAccess> {
  if (
    validCustomerSettingsPassword(
      request.headers.get("x-actes-assistant-password") ?? "",
      process.env["DASHBOARD_PASSWORD"],
    )
  ) {
    return { admin: true, phone: null, teamId: null };
  }
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (session.data.mode === "user" && session.data.customer && session.data.phone) {
    return { admin: false, phone: storedPhone(session.data.phone), teamId: null };
  }
  if (session.data.mode === "user" && session.data.teamId) {
    const { teamMemberActive } = await import("./user-team.server");
    if (await teamMemberActive(session.data.teamId))
      return { admin: false, phone: null, teamId: session.data.teamId };
  }
  return { admin: false, phone: null, teamId: null };
}

export const APP_KNOWLEDGE = `دليل التطبيق المعتمد:
الأقسام: ${Object.values(sectionLabels).join("، ")}. الخدمات: ${serviceAreas.map((s) => s.label).join("، ")}.
إدارة المسارات تجمع مسار الإدارة ومسار العملاء وأرشيف العروض وإعدادات مسار العملاء وفريق المستخدم؛ الإعدادات الخاصة محمية بكلمة مرور المسؤول والضغط المطول ثلاث ثوان.
المبيعات تبدأ باختيار المحادثات والطلبات والعروض أو الكتالوج. الدعم الفني يعرض المحادثات والتذاكر؛ بوابة المهندسين تعرض المهندسين والطلبات.
الأنظمة: ${SYS_PICK.map((s) => `${s.label}: ${isSoon(s.k) ? "قريباً تحت الإعداد، لا يبني عروضاً" : "متاح"}`).join("؛ ")}.
عروض الأسعار ودراسات PVsyst والجدوى وSLD وملف المنظومة تُجهز من بنود العرض؛ أزرار تحميل ومشاركة ترسل ملف PDF نفسه. استخدم محرك التسعير في إنشاء عرض السعر للحصول على تكلفة منظومة كاملة، لا تستبدله بتقدير من عندك.
المتابعة: SolisCloud لسوليس باللون البرتقالي وDeye Cloud لدايا باللون الأزرق؛ أزرار All وسوليس ودايا أعلى القائمة، والمحطات مرتبة أبجدياً. اعتمد في سؤال الحالة العام على ملخص جميع المحطات المصرح بها وأحدث قراءاتها المحفوظة. وقت القراءة ليس وقت السؤال؛ اذكره ولا تصف القراءة القديمة بأنها لحظية. فشل الطلب الحي ليس دليلاً على توقف المحطة ولا يثبت ضعف الإنترنت. التشغيل لا يشترط الحمل وحده: نشاط مقاس في الألواح أو الحمل أو الشبكة أو البطارية أو المولد خلال 24 ساعة يثبت نشاطاً حسب آخر قراءة، وليس قراءة لحظية؛ نسبة الشحن وحدها لا تثبت التشغيل. تغذية الحمل تتجاوز أعطال المصدر. القياسات الفارغة أو القديمة لا تثبت توقفاً ميدانياً. لا تدّع أن الجدولة تعمل أو أن تحديثاً تم دون دليل.
ربط رقم العميل: دخول مسؤول متحقق، افتح المحطة ثم زر الهاتف «ربط رقم العميل»، أدخل الجوال اليمني واحفظ. يمكن تفعيل SMS للأعطال والانقطاع وتقرير أسبوعي الجمعة 08:11 بتوقيت اليمن، برسالة فيها رابط التقرير. التنبيهات تتبع الفحص كل 15 دقيقة وليست لحظية بالثواني.
المحطات تعرض المقيس فقط؛ القيمة غير المتاحة ليست صفراً. مخطط التدفق، الرسوم، الأجهزة، البطارية، التنبيهات، المعلومات، والمحاكاة تبويبات التفاصيل؛ تفاصيل أجهزة دايا قد لا تتوفر من الربط الحالي. المحاكاة ليست قياساً حقيقياً.
دعم العملاء داخل /customer؛ تسجيل الاسم والرقم مرة للجهاز، المحادثة تصل للدعم الفني. /engineers دليل قراءة عامة؛ إدارة التسجيلات خاصة بالمسؤول.
المحادثة تنشئ العروض حصراً عبر مسار العملاء الرسمي، وتسأل عن المدخلات الناقصة فقط؛ لا تخمن أسعار منظومة أو تضف أسئلة خارج المسار. طلب الدراسة مرتبط بالعرض ورمز واتساب 785588400؛ لا تعد بإرسال أو مراجعة مهندس ما لم تؤكد حالة الطلب ذلك. لا تنفذ تعديلات إدارية أو إرسال SMS من إجابة الذكاء الاصطناعي. لا تطلب كلمات المرور في المحادثة.`;

export async function assistantKnowledge(
  access: AssistantAccess,
  question: string,
): Promise<string> {
  const { supabaseAdmin: db } = await import("./db.server");
  const parts = [
    APP_KNOWLEDGE,
    `وقت الاستعلام: ${new Date().toISOString()}. صلاحية المتحدث: ${access.admin ? "مسؤول متحقق" : access.phone ? "عميل متحقق لمحطته فقط" : access.teamId ? "عضو فريق لعروضه فقط" : "زائر، لا تعرض بيانات محطات أو سجلات خاصة"}.`,
  ];
  // Exact catalog values, freshly read on every question (no price cache).
  const { data: prices, error: priceError } = await db
    .from("catalog_items")
    .select("name,unit,price,category,specs,updated_at")
    .eq("active", true)
    .eq("kind", "item")
    .order("sort")
    .limit(1000);
  parts.push(
    priceError
      ? "تعذر قراءة الأسعار الحالية؛ لا تخمنها."
      : `أسعار الأصناف المعتمدة بالدولار، السعر للوحدة المحددة؛ null غير مسعر، و0 سعر مسجل وليس قيمة مفقودة:\n${JSON.stringify(prices ?? [])}`,
  );
  if (access.admin) {
    const { data, error } = await db
      .from("app_settings")
      .select("key,value,text_value,updated_at")
      .in("key", ["formulas", "kwh_price"])
      .limit(2);
    parts.push(
      error
        ? "تعذر قراءة المعادلات."
        : `المعادلات والإعدادات الحالية (لا تستخدم تعرفة kWh لحساب جدوى الديزل): ${JSON.stringify(data ?? [])}`,
    );
  }
  if (access.admin || access.phone) {
    let query = db
      .from("monitored_systems")
      .select("id,brand,station_id,customer_name,last_seen_at")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(500);
    if (!access.admin && access.phone) query = query.eq("customer_phone", access.phone);
    const { data: systems, error } = await query;
    if (error) parts.push("تعذر تحميل المحطات؛ لا تقل إنه لا توجد محطات.");
    else {
      parts.push(`المحطات المصرح بها (حتى 500): ${JSON.stringify(systems ?? [])}`);
      if (
        /محط|منظوم|انتاج|إنتاج|بطاري|تنبيه|عطل|متصل|توقف|قراء|تعمل|شغال|station|power|alarm|energy|battery/i.test(
          question,
        )
      ) {
        const list = systems ?? [];
        const now = Date.now();
        const yemenTime = (ts: string | null | undefined) =>
          ts && Number.isFinite(Date.parse(ts))
            ? new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Aden",
                dateStyle: "short",
                timeStyle: "short",
              }).format(new Date(ts))
            : null;
        const snapshots = [];
        // One latest row per station, four concurrent reads, no unbounded history scan.
        for (let i = 0; i < list.length; i += 4) {
          const batch = await Promise.all(
            list.slice(i, i + 4).map(async (s) => {
              const reading = await db
                .from("system_readings")
                .select("ts,pv_kw,load_kw,grid_kw,soc,battery_v,day_pv_kwh")
                .eq("system_id", s.id)
                .order("ts", { ascending: false })
                .limit(1)
                .maybeSingle();
              return { system: s, reading };
            }),
          );
          snapshots.push(...batch);
        }
        const alertResult = list.length
          ? await db
              .from("system_alerts")
              .select("system_id,kind,detail,opened_at,resolved_at")
              .in(
                "system_id",
                list.map((s) => s.id),
              )
              .is("resolved_at", null)
          : { data: [], error: null };
        const states = snapshots.map(({ system: s, reading }) => {
          const r = reading.data;
          const measured = Boolean(
            r &&
            hasTelemetryMeasurement(
              r.pv_kw,
              r.load_kw,
              r.grid_kw,
              r.soc,
              r.battery_v,
              r.day_pv_kwh,
            ),
          );
          const age = r && measured ? (now - Date.parse(r.ts)) / 60000 : null;
          const fresh = age != null && Number.isFinite(age) && age >= 0 && age < OFFLINE_HOURS * 60;
          const alerts = (alertResult.data ?? []).filter(
            (a) =>
              a.system_id === s.id &&
              (!isCriticalAlert(a.kind) || !isLoadSupplied(r?.load_kw, r?.ts, now)),
          );
          const status =
            reading.error || alertResult.error
              ? "unknown"
              : stationState(
                  r,
                  s.last_seen_at,
                  alerts.some((a) => isCriticalAlert(a.kind)),
                  now,
                );
          return {
            name: s.customer_name || s.station_id,
            brand: s.brand,
            status,
            source: "saved",
            measured,
            updatedAt: measured ? (r?.ts ?? null) : null,
            readingTimeYemen: measured ? yemenTime(r?.ts) : null,
            ageMinutes: age != null && Number.isFinite(age) ? Math.round(age) : null,
            fresh,
            powerKw: r?.pv_kw ?? null,
            loadKw: r?.load_kw ?? null,
            gridKw: r?.grid_kw ?? null,
            soc: r?.soc ?? null,
            dayKwh: r?.day_pv_kwh ?? null,
            alerts: alerts.map((a) => ({ kind: a.kind, detail: a.detail, openedAt: a.opened_at })),
            error: reading.error
              ? "تعذر قراءة القياسات المحفوظة؛ الحالة غير مؤكدة"
              : alertResult.error
                ? "تعذر قراءة التنبيهات؛ الحالة غير مؤكدة"
                : null,
          };
        });
        states.sort((a, b) =>
          a.name.localeCompare(b.name, "ar", { numeric: true, sensitivity: "base" }),
        );
        const counts = {
          total: states.length,
          working: states.filter((s) => s.status === "ok").length,
          stopped: states.filter((s) => s.status === "offline").length,
          alert: states.filter((s) => s.status === "alert").length,
          unknown: states.filter((s) => s.status === "unknown").length,
        };
        parts.push(
          `ملخص جميع المحطات المصرح بها من آخر قراءة محفوظة (ليس فحصاً حياً): ${JSON.stringify(counts)}. status: ok تعمل، offline متوقفة، alert تنبيه، unknown غير مؤكدة. استخدم readingTimeYemen عند عرض وقت القراءة بتوقيت اليمن؛ updatedAt يحمل منطقة وقته الأصلية. لا تستنتج وجود عطل ميداني من تعذر الطلب.\n${JSON.stringify(states)}`,
        );
        const normalize = (text: string) =>
          text
            .normalize("NFKC")
            .replace(/[أإآ]/g, "ا")
            .replace(/ى/g, "ي")
            .replace(/ـ|[\u064B-\u065F]/g, "")
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
        const named = list.filter(
          (s) => s.customer_name && normalize(question).includes(normalize(s.customer_name)),
        );
        // General fleet questions never depend on vendor availability. Named lookups keep the saved baseline.
        if (named.length === 1) {
          const s = named[0]!;
          const daily = await db
            .from("system_daily")
            .select("day,pv_kwh")
            .eq("system_id", s.id)
            .order("day", { ascending: false })
            .limit(31);
          parts.push(
            `تاريخ المحطة المحددة ${s.customer_name}: ${daily.error ? "تعذر قراءة السجل" : JSON.stringify(daily.data ?? [])}`,
          );
          try {
            const overview =
              s.brand === "solis"
                ? await (await import("./telemetry/solis.server")).solisOverview(s.station_id)
                : (
                    await (
                      await import("./telemetry/deye-view.server")
                    ).deyeView(s.id, s.station_id, "overview", "day", "")
                  ).overview;
            if (
              !overview ||
              !overview.updatedAt ||
              !Number.isFinite(Date.parse(overview.updatedAt)) ||
              !hasTelemetryMeasurement(
                overview.powerKw,
                overview.loadKw,
                overview.gridKw,
                overview.soc,
                overview.dayKwh,
              )
            )
              throw new Error("No dated measurements");
            const {
              powerKw,
              loadKw,
              gridKw,
              batteryKw,
              soc,
              dayKwh,
              monthKwh,
              yearKwh,
              totalKwh,
              updatedAt,
            } = overview;
            const ageMinutes = (now - Date.parse(updatedAt)) / 60000;
            const liveStatus = stationState(
              {
                ts: updatedAt,
                pv_kw: powerKw,
                load_kw: loadKw,
                grid_kw: gridKw,
                battery_kw: batteryKw,
                soc,
                battery_v: null,
                day_pv_kwh: dayKwh,
              },
              updatedAt,
              (alertResult.data ?? []).some((a) => a.system_id === s.id && isCriticalAlert(a.kind)),
              now,
            );
            parts.push(
              `قراءة المصدر للمحطة المحددة؛ قارن وقتها بالمحفوظ واختر الأحدث، ولا تستخدم حالة المصدر لتجاهل تغذية الحمل الحديثة: ${JSON.stringify({ name: s.customer_name, status: liveStatus, fresh: ageMinutes >= 0 && ageMinutes < OFFLINE_HOURS * 60, ageMinutes: Math.round(ageMinutes), powerKw, loadKw, gridKw, batteryKw, soc, dayKwh, monthKwh, yearKwh, totalKwh, updatedAt, readingTimeYemen: yemenTime(updatedAt) })}`,
            );
          } catch {
            parts.push(
              `تعذر الفحص الحي للمحطة ${s.customer_name}؛ استخدم قراءتها المحفوظة أعلاه واذكر وقتها، أو قل لا توجد قراءة مؤكدة إن كانت فارغة. سبب تعذر الطلب غير مؤكد؛ لا تنسبه للإنترنت أو توقف المحطة.`,
            );
          }
        }
      }
    }
  }
  if (
    (access.admin || access.phone || access.teamId) &&
    /عرض|عروض|طلب|تذكر|تذاكر|quote|order|ticket/i.test(question)
  ) {
    let q = db
      .from("quotes")
      .select("quote_no,total,items,created_at")
      .order("created_at", { ascending: false })
      .limit(30);
    if (!access.admin)
      q = access.phone
        ? q.eq("phone", access.phone)
        : q.eq("created_by_team_id", access.teamId ?? "");
    const { data, error } = await q;
    parts.push(
      error
        ? "تعذر قراءة عروض الأسعار."
        : `عروض الأسعار المصرح بها، أحدث 30: ${JSON.stringify(data ?? [])}`,
    );
    if (access.admin || access.phone) {
      for (const table of ["orders", "support_tickets"] as const) {
        let q = db
          .from(table)
          .select(
            table === "orders" ? "invoice_no,status,created_at" : "ticket_no,status,created_at",
          )
          .order("created_at", { ascending: false })
          .limit(30);
        if (!access.admin && access.phone) q = q.eq("phone", access.phone);
        const { data, error } = await q;
        parts.push(`${table}: ${error ? "تعذر قراءة السجلات" : JSON.stringify(data ?? [])}`);
      }
    }
  }
  return parts.join("\n\n");
}
