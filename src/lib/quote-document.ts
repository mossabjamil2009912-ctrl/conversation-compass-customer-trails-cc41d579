import type { Line } from "./quote-calculations";
const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const money = (n: number) =>
  "$ " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Spec printed verbatim as one continuous line, exactly as stored in the catalog.
const specRow = (s: string) => {
  const i = s.indexOf(":");
  const body = i > 0 && i < 60 ? `<b>${esc(s.slice(0, i + 1))}</b>${esc(s.slice(i + 1))}` : esc(s);
  return `<div class="sl">${body}</div>`;
};

export function quoteBody(
  no: string,
  cust: { name: string; phone: string; city: string },
  lines: Line[],
  notes: string,
) {
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const o = location.origin;
  const d = new Date();
  const p2 = (n: number) => String(n).padStart(2, "0");
  const date = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const h = d.getHours() % 12 || 12;
  const stamp = `${date} ${p2(h)}:${p2(d.getMinutes())} ${d.getHours() >= 12 ? "PM" : "AM"}`;
  const ltr = (s: string) => `<span class="ltr">${esc(s)}</span>`;
  const rows = lines
    .map(
      (l, i) =>
        `<tr class="it"><td class="c">${i + 1}</td><td class="nm"><div class="t">${esc(l.name)}</div>${l.specs.length ? `<div class="sp">${l.specs.map(specRow).join("")}</div>` : ""}</td>${/تركيب/.test(l.name) ? `<td class="c"></td><td class="c"></td><td class="m"></td>` : `<td class="c">${esc(l.unit ?? "حبة")}</td><td class="c">${l.qty}</td><td class="m">${ltr(money(l.price))}</td>`}<td class="m">${ltr(money(l.price * l.qty))}</td></tr>`,
    )
    .join("");
  const noteList = [
    "الأسعار غير شاملة أعمال التركيب ما لم يُذكر خلاف ذلك.",
    ...(lines.some((l) => /كابل/.test(l.name))
      ? ["كمية الكابل (1 متر) لتحديد سعر المتر، ويُحدد الطول الفعلي حسب مسافة الموقع."]
      : []),
    ...(notes ? [notes] : []),
  ];
  const css = `.qt{font-family:Cairo,sans-serif;color:#1a1a1a;direction:rtl;width:190mm;margin:0 auto;font-size:11px;background:#fff;letter-spacing:0;word-spacing:0}
  .qt *{box-sizing:border-box;letter-spacing:0}
  .qt .ltr{direction:ltr;unicode-bidi:isolate;display:inline-block}
  .qt bdi{unicode-bidi:isolate}
  .qt .hdr{width:100%;display:block}
  .qt .info{width:100%;border-collapse:collapse;margin:8px 0 8px;font-size:11.5px}
  .qt .info td{border:0;padding:2px 4px;vertical-align:middle}
  .qt .info .l{color:#666;width:90px;white-space:nowrap}
  .qt .info .val{font-weight:700}
  .qt .info .gap{width:24px}
  .qt .items{width:100%;border-collapse:collapse;table-layout:fixed}
  .qt .items th{background:#ed1c24;color:#000;font-weight:700;font-size:10px;border:1px solid #c4161d;padding:4px 3px;text-align:center}
  .qt .items td{border:1px solid #bdbdbd;vertical-align:top;padding:4px 4px;font-size:9.5px}
  .qt .items tr.it:nth-child(even) td{background:#fafafa}
  .qt td.c{text-align:center;font-weight:700}
  .qt td.m{text-align:center;font-weight:700;white-space:nowrap}
  .qt .t{font-weight:800;font-size:10.5px;line-height:1.4;margin-bottom:3px;text-align:right}
  .qt .sp{font-size:8.5px;line-height:1.45;text-align:right}
  .qt .sp .sl{padding:1px 0;border-top:1px dotted #e0e0e0;unicode-bidi:plaintext}
  .qt .sp .sl:first-child{border-top:0}
  .qt .sp b{font-weight:700;color:#222}
  .qt tr{page-break-inside:avoid}
  .qt .tot td{font-weight:800;font-size:11px;padding:5px 4px;border:1px solid #bdbdbd}
  .qt .tot .lbl{background:#f1f1f1;text-align:left}
  .qt .tot td.m{color:#ed1c24;background:#fff}
  .qt .notes{font-size:10px;margin-top:10px;line-height:1.8}
  .qt .notes b{color:#ed1c24}
  .qt .ft{width:100%;border-collapse:collapse;margin-top:18px;border-top:1.5px solid #ed1c24;font-size:9px;color:#444}
  .qt .ft td{padding:6px 4px 0;vertical-align:middle}
  .qt .ft img{height:46px;display:block}`;
  const info = (l: string, v: string) => `<td class="l">${l}</td><td class="val">${v}</td>`;
  const html = `<div class="qt"><img class="hdr" src="${o}/__l5e/assets-v1/e554ed7f-77f9-41fd-a0f5-5073953ed398/quote-header.jpg">
  <table class="info"><tbody>
  <tr>${info("الأخوة:", esc(cust.name || "..........."))}<td class="gap"></td>${info("رقم العرض:", ltr(no))}</tr>
  <tr>${info("الموقع:", esc(cust.city || "—"))}<td class="gap"></td>${info("التاريخ:", ltr(date))}</tr>
  <tr>${info("الموبايل:", cust.phone ? ltr("+" + cust.phone.replace(/^\+/, "")) : "—")}<td class="gap"></td>${info("العملة:", "الدولار الأمريكي")}</tr>
  </tbody></table>
  <table class="items"><colgroup><col style="width:22px"><col><col style="width:40px"><col style="width:38px"><col style="width:70px"><col style="width:76px"></colgroup>
  <thead><tr><th>م</th><th>الصنف والمواصفات</th><th>الوحدة</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
  <tbody>${rows}<tr class="tot"><td colspan="5" class="lbl">الإجمالي الكلي</td><td class="m">${ltr(money(total))}</td></tr></tbody></table>
  <table class="ft"><tr><td style="width:56px"><img src="${o}/__l5e/assets-v1/aaac06f7-5b4d-46ba-a44e-29c7f8ec4e55/quote-qr.jpg"></td><td style="text-align:center"><span class="ltr">www.actesgroup.com · info@actesgroup.com</span></td><td style="text-align:left;white-space:nowrap">طبع بواسطة: <span class="ltr">ACTES</span> · <span class="ltr">${stamp}</span></td></tr></table></div>`;
  return { css, html };
}

export function quoteHtml(
  no: string,
  cust: { name: string; phone: string; city: string },
  lines: Line[],
  notes: string,
) {
  const { css, html } = quoteBody(no, cust, lines, notes);
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(no)}</title><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800&display=swap" rel="stylesheet"><style>@page{size:A4;margin:8mm 10mm}body{margin:0}${css}</style></head><body>${html}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))</script></body></html>`;
}

const toDataUrl = async (url: string) => {
  const b = await (await fetch(url)).blob();
  return await new Promise<string>((r) => {
    const f = new FileReader();
    f.onload = () => r(f.result as string);
    f.readAsDataURL(b);
  });
};
let assetCache: Promise<{ fontCss: string; imgs: Record<string, string> }> | null = null;
// Fonts & images inlined as data URLs so preview and PDF render with identical fonts.
function quoteAssets() {
  if (!assetCache)
    assetCache = (async () => {
      const o = location.origin;
      const [ar, la, hdr, qr] = (await Promise.all(
        [
          `${o}/__l5e/assets-v1/c2a15df4-b444-4c4c-bee9-7ec27b16aa63/cairo-ar.woff2`,
          `${o}/__l5e/assets-v1/4e27e124-411e-4f5e-8eeb-5464c2a89021/cairo-la.woff2`,
          `${o}/__l5e/assets-v1/f4effca3-501c-45a6-9e61-a8052e67d2a7/quote-header.jpg`,
          `${o}/__l5e/assets-v1/34e134ff-9b7d-4da9-b5cd-7cc1c65e1603/quote-qr.jpg`,
        ].map(toDataUrl),
      )) as [string, string, string, string];
      const ff = (src: string, range: string) =>
        `@font-face{font-family:Cairo;font-weight:200 1000;font-style:normal;src:url(${src}) format('woff2');unicode-range:${range}}`;
      return {
        fontCss:
          ff(ar, "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC") +
          ff(la, "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212"),
        imgs: {
          [`${o}/__l5e/assets-v1/f4effca3-501c-45a6-9e61-a8052e67d2a7/quote-header.jpg`]: hdr,
          [`${o}/__l5e/assets-v1/34e134ff-9b7d-4da9-b5cd-7cc1c65e1603/quote-qr.jpg`]: qr,
        } as Record<string, string>,
      };
    })().catch((e) => {
      assetCache = null;
      throw e;
    });
  return assetCache!;
}

export async function quoteDoc(
  no: string,
  cust: { name: string; phone: string; city: string },
  lines: Line[],
  notes: string,
) {
  const { css, html } = quoteBody(no, cust, lines, notes);
  const { fontCss, imgs } = await quoteAssets();
  let h = html;
  for (const [u, d] of Object.entries(imgs)) h = h.split(u).join(d);
  return { css: fontCss + css, html: h };
}

export async function quotePdfBase64(
  no: string,
  cust: { name: string; phone: string; city: string },
  lines: Line[],
  notes: string,
) {
  const { css, html } = await quoteDoc(no, cust, lines, notes);
  // Real vector PDF (selectable, sharp text) laid out by the browser — see dom-pdf.ts.
  const { vectorFlowPdf } = await import("@/lib/dom-pdf");
  const bytes = await vectorFlowPdf(
    `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>body{margin:0;background:#fff}${css}</style></head><body>${html}</body></html>`,
    { width: 760, root: ".qt", breakAt: ".qt tr", mx: 5, my: 6 },
  );
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
