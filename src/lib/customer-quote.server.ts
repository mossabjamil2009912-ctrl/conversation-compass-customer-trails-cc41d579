import { customerQuote, type QuoteRequest } from "./customer-quote-engine";
import { mergeFormulas } from "./formulas";
import { parseVisibility } from "./customer-link";
import type { CatItem } from "./auto-rules";

/** Caller authenticates first. Read current settings for every bot turn; no stale catalog cache. */
export async function loadCustomerQuoteContext() {
  const { supabaseAdmin } = await import("./db.server");
  const { data: settings, error } = await supabaseAdmin
    .from("app_settings")
    .select("key,value,text_value")
    .in("key", ["formulas", "kwh_price", "customer_visibility"]);
  if (error) throw new Error(error.message);
  const items: CatItem[] = [];
  let after = "";
  for (;;) {
    let q = supabaseAdmin
      .from("catalog_items")
      .select("key,name,unit,price,category,specs,kind,active,auto_rules")
      .eq("active", true)
      .eq("kind", "item")
      .order("key")
      .limit(200);
    if (after) q = q.gt("key", after);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    if (!data.length) break;
    items.push(...data);
    after = data[data.length - 1]!.key;
    if (items.length > 5000) throw new Error("حجم قائمة الأصناف يتجاوز الحد المدعوم");
  }
  const get = (key: string) => settings.find((s) => s.key === key);
  let raw: unknown = null;
  try {
    raw = JSON.parse(get("formulas")?.text_value ?? "null");
  } catch {
    /* defaults */
  }
  return {
    items,
    formulas: mergeFormulas(raw),
    price: Number(get("kwh_price")?.value) || 290,
    hidden: parseVisibility(get("customer_visibility")?.text_value).hidden,
  };
}

export async function liveCustomerQuote(request: QuoteRequest) {
  return customerQuote(request, await loadCustomerQuoteContext());
}
