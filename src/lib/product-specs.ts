import { matchesProductBrand, normalizeProductText, parseCatalogRequest, productRequest } from "./catalog-pick";

export type SpecItem = { key: string; name: string; specs: unknown };

export function specificationQuestion(text: string, previous?: string): string | null {
  if (parseCatalogRequest(text)) return null;
  if (/مواصفات|specifications?|\bspecs\b/i.test(text)) return text;
  if (previous && /مواصفات|specifications?|\bspecs\b/i.test(previous) &&
      /^\s*[\d٠-٩۰-۹.]+\s*(?:كيلو|kw|kwh|وات|w)?\s*$/i.test(text))
    return `${previous.replace(/[\d٠-٩۰-۹]+(?:\.[\d٠-٩۰-۹]+)?/g, "")} ${text}`;
  return null;
}

export function itemSpecifications(items: SpecItem[], question: string): string {
  const { brand, kw } = productRequest(question);
  if (!brand) return "حدد اسم المنتج والموديل المطلوب لعرض مواصفاته المسجلة.";
  const found = items.filter((item) => matchesProductBrand(item.name, brand) &&
    (kw === null || [...normalizeProductText(item.name).matchAll(/\d+(?:\.\d+)?/g)]
      .some((m) => Number(m[0]) === kw)));
  if (found.length > 1) return `حدد المنتج المطلوب لعرض مواصفاته:\n${found.map((item) => `- ${item.name}`).join("\n")}`;
  const item = found[0];
  if (!item) return "لا توجد مواصفات مسجلة لمنتج مطابق في قائمة الأصناف.";
  const specs = Array.isArray(item.specs) ? item.specs.filter((s): s is string => typeof s === "string" && !!s.trim())
    : item.specs && typeof item.specs === "object" ? Object.entries(item.specs).map(([key, value]) => `${key}: ${String(value)}`) : [];
  return specs.length ? `**${item.name}**\n${specs.map((s) => `- ${s}`).join("\n")}`
    : `**${item.name}**\nلا توجد مواصفات مكتوبة لهذا المنتج في قائمة الأصناف.`;
}