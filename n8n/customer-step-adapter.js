// ACTES_SHARED_CUSTOMER_FLOW: insert before the legacy dispatcher, after bot secrets are initialized.
// Only transport and session persistence live here. All questions, labels, choices and math come from the app.
var __cqSaved = null;
try {
  if (String(pump_capacity).indexOf("CQ1:") === 0)
    __cqSaved = JSON.parse(String(pump_capacity).slice(4));
} catch (e) {}
var __cqEntry =
  text === "quote_start" ||
  step === "menu_sys3" ||
  ((step === "quote_menu" || step === "main_menu") && text === "1");
var __cqResume =
  __cqSaved &&
  ["qnext_ask", "rep_next", "buy_ask"].indexOf(step) >= 0 &&
  !/^aq_|^buy_|^study_|^sld_/.test(text);
if (text !== "0" && (__cqEntry || /^cq_/.test(step) || __cqResume)) {
  try { text = $("Prepare Customer Step").first().json.customer_flow_input || text; } catch (e) {}
  var __cqInput = __cqEntry && step !== "menu_sys3" ? "" : text;
  var __cqState =
    __cqEntry && step !== "menu_sys3"
      ? { state: { answers: [] }, draft: {} }
      : __cqSaved || { state: { answers: [] }, draft: {} };
  var __cqRequest = {
    state: __cqState.state,
    draft: __cqState.draft || {},
    input: step === "cq_name" ? "" : __cqInput,
  };
  var __cqResult = null;
  try {
    // The HTTP node uses encrypted Header Auth; Code never reads or stores the key.
    __cqResult = $("Customer Step API").first().json;
    if (!__cqResult || !__cqResult.step || !__cqResult.state || !__cqResult.wa_payload)
      throw new Error("Invalid customer step response");
  } catch (__cqError) {
    var __cqMsg = "تعذر تحميل مسار العملاء؛ أرسل رسالتك مرة أخرى. إجاباتك محفوظة.";
    return [
      {
        json: Object.assign({}, session, {
          phone: phone,
          message_id: message_id,
          phone_number_id: phone_number_id,
          step: /^cq_/.test(step) ? step : "cq_step",
          pump_capacity: "CQ1:" + JSON.stringify(__cqState),
          updated_at: now,
          text_response: __cqMsg,
          wa_payload: {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: phone,
            type: "text",
            text: { body: __cqMsg },
          },
          send_quote_file: false,
          send_study_file: false,
          has_followup: false,
          has_pre_text: false,
          has_extra: false,
          has_inv_img: false,
          needs_human: false,
        }),
      },
    ];
  }
  var __cqAction = __cqResult.selectedAction || "";
  var __cqSend = false;
  var __cqPayload = __cqResult.wa_payload;
  __cqPayload.to = phone;
  var __cqStep = __cqResult.step.terminal ? "cq_result" : "cq_step";
  if (step === "cq_name" && text !== "back_step" && text !== "العودة خطوة") {
    if (
      String(text).trim().length >= 2 &&
      String(text).trim().length <= 120 &&
      text !== "__invalid_flow__" &&
      !/^cq:/.test(text)
    ) {
      customer_name = String(text).trim();
      __cqAction = "quote";
    } else __cqAction = "name";
  }
  if (step === "cq_name" && (text === "back_step" || text === "العودة خطوة")) __cqAction = "";
  if ((__cqAction === "quote" && !customer_name) || __cqAction === "name") {
    __cqStep = "cq_name";
    __cqPayload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone,
      type: "text",
      text: { body: "اكتب اسمك لحفظ عرض السعر\n\n00 — → رجوع" },
    };
  } else if (__cqAction === "quote") {
    __cqSend = true;
    quote_number = "ACTES-Q-" + Date.now().toString(36).toUpperCase();
  }
  var __cqFlowId = "";
  try { __cqFlowId = $vars.ACTES_CUSTOMER_FLOW_ID || ""; } catch (e) {}
  var __cqFlowStep = __cqStep === "cq_name"
    ? { id: "name", title: "اكتب اسمك لحفظ عرض السعر", fields: [{ id: "name", label: "الاسم" }] }
    : __cqResult.step;
  var __cqFlow = cqFlowPayload(__cqFlowStep, phone, message_id, __cqFlowId, __cqPayload);
  __cqPayload = __cqFlow.payload;
  pump_capacity = "CQ1:" + JSON.stringify(Object.assign({ state: __cqResult.state, draft: __cqResult.draft || {} }, __cqFlow.flow ? { flow: __cqFlow.flow } : {}));
  var __cqItems = (__cqResult.lines || []).map(function (l) {
    return {
      key: l.key,
      name: l.name,
      details: l.specs || [],
      unit: l.unit || "",
      qty: l.qty,
      price: l.price,
      total: Math.round(l.qty * l.price * 100) / 100,
    };
  });
  var __cqTotal =
    Math.round(
      __cqItems.reduce(function (n, l) {
        return n + l.total;
      }, 0) * 100,
    ) / 100;
  if (__cqResult.step.terminal) {
    menu_choice = __cqResult.type === "res" ? "1" : "2";
    system_type = __cqItems
      .filter(function (l) {
        return /^INV_/.test(l.key);
      })
      .map(function (l) {
        return l.name + " × " + l.qty;
      })
      .join(" / ");
    phase_type = __cqItems.some(function (l) {
      return /^INV_.*_HV$/.test(l.key);
    })
      ? "hv"
      : "lv";
    peak_load = String(__cqResult.daily * 26);
    quote_items = __cqItems;
    var __cqNumber = quote_number || "ACTES-Q-" + Date.now().toString(36).toUpperCase();
    quote_number = __cqNumber;
    var __cqPacked = packQuoteContext(__cqNumber, __cqItems);
    project_type = "Q|" + __cqNumber + "||" + __cqTotal + "|QS=" + __cqPacked;
    // Reports and purchase continue with the exact same completed quote in the customer page.
    // A signed link resumes the answers without exposing or replacing any administrator session.
    if (__cqAction && __cqAction !== "quote" && __cqAction !== "name") {
      try {
        var __cqLink = { url: __cqResult.customer_url };
        if (!__cqLink || !__cqLink.url) throw new Error("Missing customer link");
        var __cqTitle = (__cqResult.step.options || []).filter(function (o) {
          return o.id === __cqAction;
        })[0];
        __cqPayload = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: phone,
          type: "text",
          text: {
            body: (__cqTitle ? __cqTitle.label : "ملف المنظومة") + "\n" + __cqLink.url,
            preview_url: false,
          },
        };
      } catch (__cqLinkError) {
        __cqPayload = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: phone,
          type: "text",
          text: { body: "تعذر فتح الملف؛ اختر الزر مرة أخرى. إجاباتك محفوظة." },
        };
      }
    }
  }
  return [
    {
      json: Object.assign({}, session, {
        phone: phone,
        message_id: message_id,
        phone_number_id: phone_number_id,
        text_response:
          (__cqPayload.text || {}).body || ((__cqPayload.interactive || {}).body || {}).text || "",
        wa_payload: __cqPayload,
        step: __cqStep,
        lang: "ar",
        menu_choice: menu_choice,
        customer_name: customer_name,
        system_type: system_type,
        peak_load: peak_load,
        pump_capacity: pump_capacity,
        project_type: project_type,
        phase_type: phase_type,
        updated_at: now,
        cart: session.cart || "[]",
        quote_number: quote_number,
        quote_file_name: "عرض سعر " + quote_number + ".pdf",
        quote_caption: "عرض السعر",
        quote_file_url: "",
        quote_items: __cqItems,
        item_quote: __cqSend,
        send_quote_file: __cqSend,
        canonical_quote: {
          quote_number: quote_number,
          customer_name: customer_name,
          currency: "الدولار الأمريكي",
          items: __cqItems,
          grand_total: __cqTotal,
        },
        grand_total: __cqTotal,
        has_followup: false,
        has_pre_text: false,
        has_extra: false,
        has_inv_img: false,
        send_study_file: false,
        make_sld: false,
        needs_human: false,
        notify_employee: false,
        quote_images: [],
        has_quote_images: false,
        quote_catalogs: [],
        has_catalogs: false,
      }),
    },
  ];
}
// END ACTES_SHARED_CUSTOMER_FLOW
