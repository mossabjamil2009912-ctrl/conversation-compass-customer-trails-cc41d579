// Pure logic: turn "أرسل كتالوج سوليس 50" into one matching catalog.
export type PickCat = {
  id: string;
  title: string;
  keywords: string;
  created_at?: string;
  doc_type?: string;
  brand?: string;
};

const BRANDS: [RegExp, string][] = [
  [/سول[يى]?[سز]|solis/i, "solis"],
  [/دا[يى]|ديي|deye/i, "deye"],
  [/بايلونتك|بيلونتك|بايلون|بيلون|بلونتك|pylon ?tech/i, "pylontech"],
  [/سانتك|سنتك|صنتك|صن تك|suntech/i, "suntech"],
  [/هايث[يى]وم|ه[يى]ث[يى]وم|hithium/i, "hithium"],
  [/ل[يى]و? ?باور|لاي ?باور|lipower|li ?power/i, "lipower"],
  [/ف[يى]د[يو]?و?س|fidus/i, "fidus"],
  [/ه[يى]رو|هيروي|heroee/i, "heroee"],
];
const digits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

export const brandOf = (s: string) => BRANDS.find(([r]) => r.test(s))?.[1] ?? null;

export const normalizeProductText = (s: string) =>
  digits(s)
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F]/g, "");

export function productRequest(text: string) {
  const t = normalizeProductText(text);
  const kw = t.match(/\d+(?:\.\d+)?/);
  const brand =
    brandOf(t) ??
    t
      .replace(
        /اريد|ابغي|ابغى|هات|ارسل(?:ي|لي)?|اعطني|ممكن|لو سمحت|كتالوج|كاتالوج|catalog|مواصفات|specifications?|specs?|ما هي|ماهي|ما|هي|المنتج|ملف|pdf|كيلو(?:وات)?|ساعة|وات|\d+(?:\.\d+)?|[؟?،,]/gi,
        " ",
      )
      .trim();
  return { brand, kw: kw ? Number(kw[0]) : null };
}

export function matchesProductBrand(text: string, brand: string) {
  const known = BRANDS.find(([, b]) => b === brand);
  return known ? known[0].test(text) : normalizeProductText(text).includes(brand);
}

export function documentType(text: string): string {
  if (/datasheet|data ?sheet|داتا ?شيت|داتاشيت/i.test(text)) return "datasheet";
  if (/فيديو|فديو|video/i.test(text)) return "video";
  if (/شهاد|مطابق|certificate|declaration/i.test(text)) return "certificate";
  if (/توافق|compatibility|matching/i.test(text)) return "compatibility";
  if (/ضمان|warranty/i.test(text)) return "warranty";
  if (/دليل|دليلات|manual/i.test(text)) return "manual";
  if (/طريقة التركيب|تركيب/i.test(text)) return "guide";
  if (/إرشاد|ارشاد|guide/i.test(text)) return "guide";
  return "datasheet";
}

/** Detects a catalog request; returns brand and optional power in kW. */
export function parseCatalogRequest(text: string): { brand: string; kw: number | null } | null {
  const t = digits(text);
  if (
    !/كتالوج|كاتالوج|كتلوج|كتالوك|كاتلوج|كتالوق|داتا ?شيت|داتاشيت|datasheet|data ?sheet|catalog|بروشور|نشرة|دليل|دليلات|manual|شهاد|certificate|فيديو|فديو|video|ضمان|warranty|توافق|compatibility|guide|إرشاد|ارشاد|طريقة التركيب|تركيب/i.test(
      t,
    )
  )
    return null;
  const brand = productRequest(t).brand;
  if (!brand) return null;
  const m = t.match(/(\d+(?:\.\d+)?)/);
  return { brand, kw: m ? Number(m[1]) : null };
}

/** Resolve only an unambiguous document follow-up; never replace an explicitly named product. */
export function contextualCatalogText(text: string, previous?: string): string {
  if (!previous || brandOf(text)) return text;
  const t = normalizeProductText(text);
  if (/دليله|دليلها|كتالوجه|كتالوجها|ملفه|ملفها|شهادته|ضمانه/.test(t)) {
    const type = /دليل/.test(t)
      ? "دليل"
      : /شهاد/.test(t)
        ? "شهادة"
        : /ضمان/.test(t)
          ? "ضمان"
          : "كتالوج";
    return `${type} ${previous}`;
  }
  if (/^\s*[\d.]+\s*(?:كيلو|kw|kwh|وات|w)?\s*$/i.test(t))
    return `${previous.replace(/[\d٠-٩۰-۹]+(?:\.[\d٠-٩۰-۹]+)?/g, "")} ${text}`;
  return text;
}

function covers(c: PickCat, kw: number): number {
  let s = 0;
  const model = digits(`${c.title} ${c.keywords}`);
  for (const r of model.matchAll(/\((\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\)/g)) {
    if (kw >= Number(r[1]) - 0.5 && kw <= Number(r[2]) + 0.5)
      s = Math.max(s, 9 + 1 / Math.max(1, Number(r[2]) - Number(r[1])));
  }
  const title = digits(c.title).replace(/[–—]/g, "-");
  const titleRanges = [...title.matchAll(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g)];
  for (const r of titleRanges) {
    const low = Number(r[1]),
      high = Number(r[2]);
    if (kw >= low - 0.5 && kw <= high + 0.5) s = Math.max(s, 7 + 1 / Math.max(1, high - low));
  }
  const explicit = [
    ...model.matchAll(/(\d+(?:\.\d+)?)\s*(?:kwh|kw|k(?=[^a-z]|$)|كيلو|وات|w(?=[^a-z]|$))/gi),
  ].map((r) => Number(r[1]));
  const exact = new RegExp(
    `(^|[^\\d.])${kw}(?![\\d.])\\s*(?:kwh|kw|k(?=[^a-z]|$)|كيلو|وات|w(?=[^a-z]|$))`,
    "i",
  ).test(model);
  if (
    !titleRanges.length &&
    explicit.length &&
    !explicit.includes(kw) &&
    (c.doc_type || documentType(c.title)) === "datasheet"
  )
    return 0;
  if (explicit.includes(kw) || exact) s = Math.max(s, 8);
  // Model codes carry the capacity without a unit: FB-L-16 is the 16 kWh unit.
  if (new RegExp(`(^|[^\\d.])${kw}(?![\\d.])`, "i").test(model)) s = Math.max(s, 6);
  // "5 kW" asks for the 5.12 unit: whole-number requests match a decimal model code.
  if (Number.isInteger(kw) && new RegExp(`(^|[^\\d.])${kw}\\.\\d+(?![\\d.])`).test(model))
    s = Math.max(s, 6);
  const words = digits(`${c.title} ${c.keywords}`).replace(/[–—]/g, "-");
  for (const r of words.matchAll(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g)) {
    if (kw >= Number(r[1]) - 0.5 && kw <= Number(r[2]) + 0.5) s = Math.max(s, 5);
  }
  if (new RegExp(`(^|[^\\d.])${kw}(?![\\d.])\\s*(k|kw|كيلو)`, "i").test(words)) s = Math.max(s, 3);
  if (new RegExp(`(^|[^\\d.])${kw}(?![\\d.])\\s*(w|وات)`, "i").test(words)) s = Math.max(s, 3);
  // Brand-wide papers (warranty, compatibility, declaration) carry no capacity: keep them as a fallback.
  const type = c.doc_type || documentType(c.title);
  const hasCapacity =
    /\d+(?:\.\d+)?\s*(?:kwh|kw|k(?=[^a-z]|$)|كيلو|وات|w(?=[^a-z]|$))/i.test(model) ||
    /\d+\s*-\s*\d+/.test(words);
  if (!s && ["warranty", "compatibility", "certificate"].includes(type) && !hasCapacity) s = 1;
  return s;
}

export type PickResult =
  | { kind: "one"; cat: PickCat }
  | { kind: "ask"; options: string[] }
  | { kind: "none"; options: string[] };

export function pickCatalog(
  cats: PickCat[],
  brand: string,
  kw: number | null,
  type = "datasheet",
): PickResult {
  // Arabic "شهادة" covers both conformity certificates and warranty cards.
  const family =
    type === "certificate"
      ? ["certificate", "warranty"]
      : type === "warranty"
        ? ["warranty", "certificate"]
        : type === "manual"
          ? ["manual", "guide"]
          : [type];
  // Fidus is a Pylontech series: its files are stored under the Pylontech brand.
  const mine = cats
    .filter(
      (c) =>
        c.brand === brand ||
        matchesProductBrand(`${c.title} ${c.keywords}`, brand) ||
        (brand === "fidus" && /fidus|ف[يى]دوس/i.test(`${c.title} ${c.keywords}`)),
    )
    .filter((c) => family.includes(c.doc_type || documentType(c.title)));
  const titles = [...new Set(mine.map((c) => c.title))];
  if (kw == null) {
    const primary = mine.filter((c) => (c.brand || brandOf(c.title)) === brand);
    if (primary.length === 1 && primary[0]) return { kind: "one", cat: primary[0] };
    const only = mine[0];
    if (titles.length === 1 && only) return { kind: "one", cat: only };
    return mine.length ? { kind: "ask", options: titles } : { kind: "none", options: [] };
  }
  const scored = mine
    .map((c) => ({ c, s: covers(c, kw) - (/دليل|manual/i.test(c.title) ? 2 : 0) }))
    .filter((x) => covers(x.c, kw) > 0)
    .sort(
      (a, b) =>
        b.s - a.s || String(b.c.created_at ?? "").localeCompare(String(a.c.created_at ?? "")),
    );
  return scored[0] ? { kind: "one", cat: scored[0].c } : { kind: "none", options: titles };
}
