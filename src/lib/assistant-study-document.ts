import type { QuoteResult } from "./customer-quote-engine";
/** Browser-only generation invoked on explicit study request, using the same quote-derived reports. */
export async function assistantStudyDocument(result: QuoteResult, quote: Uint8Array) {
  const [
    { specFromLines },
    { itemsFromLines },
    { buildReport },
    { buildSld },
    { SANAA_SITE, simulate },
    { feasibility },
    { feasibilityHtml },
    { htmlPagesToPdf },
    { mergePdfs },
  ] = await Promise.all([
    import("./report-spec"),
    import("./report-items"),
    import("./pvsyst-pdf"),
    import("./sld-pdf"),
    import("./pvsyst-calc"),
    import("./feasibility-calc"),
    import("./feasibility-report"),
    import("./html-pdf"),
    import("./file-share"),
  ]);
  const spec = specFromLines(result.lines);
  if (!spec) throw new Error("لا تتوفر بيانات كافية للدراسة والمخطط");
  const items = itemsFromLines(result.lines);
  const sim = simulate({ ...spec, dailyKwh: result.daily }, SANAA_SITE);
  const total = result.lines.reduce((s, l) => s + l.price * l.qty, 0);
  const calc = feasibility({
    capex: total,
    annualKwh: Math.round(Math.min(sim.produced, result.daily * 365)),
    dieselPrice: 1.1,
    batteryCapex: result.lines
      .filter((l) => /^(BAT_|CAB_)/.test(l.key))
      .reduce((s, l) => s + l.price * l.qty, 0),
  });
  const html = feasibilityHtml(calc, {
    company: "عميل ACTES",
    city: "بيانات صنعاء المرجعية — الموقع الفعلي غير محدد",
    reference: "دراسة تقديرية مولدة آلياً من عرض السعر، وليست مراجعة مهندس ميدانية",
    kwp: (spec.panels * (spec.panelW ?? 720)) / 1000,
    invKw: spec.kw,
    invCount: spec.invCount,
    batKwh: spec.batKwh,
  });
  const [pv, sld, feas] = await Promise.all([
    buildReport(
      "ACTES — دراسة تقديرية ببيانات صنعاء المرجعية",
      { ...spec, dailyKwh: result.daily, pitch: 5 },
      SANAA_SITE,
      new Date(),
      items,
    ),
    buildSld("ACTES — مخطط من بنود عرض السعر", spec, new Date(), items, {
      theme: "light",
      orientation: "portrait",
    }),
    htmlPagesToPdf(html),
  ]);
  return mergePdfs([quote, pv, feas, sld]);
}
