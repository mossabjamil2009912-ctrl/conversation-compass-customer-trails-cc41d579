import { customerResultActions } from "./customer-result-actions";
import { specFromLines } from "./report-spec";
// One synchronous, replayable customer wizard. Web and WhatsApp only render its DTOs.
import { z } from "zod";
import {
  F,
  applyEquations,
  mergeFormulas,
  exceedsLvNightLimit,
  pickGridPanel,
  type Formulas,
} from "./formulas";
import { applyAutoRules, type CatItem } from "./auto-rules";
import { SYS_PICK, isSoon, soonNotice, type SysKey } from "./quote-systems";
import { pageChoice, visId } from "./customer-link";
import {
  dailyNeed,
  optionsForCom,
  optionsForResBill,
  eqEligible,
  templateOf,
  inverterChoices,
  tiersFrom,
  tiersDayNight,
  catalogKeyFor,
  orderLines,
  RES_INV_KEY,
  type Line,
  type Preset,
  type ComMethod,
} from "./quote-calculations";
import {
  buildSystem,
  inverterOptions,
  inverterOptionsForLoad,
  groupBySize,
  brandOf,
  BRAND_LABEL,
} from "./sizing";
import {
  adjustNeed,
  adjustNightPct,
  describeSource,
  OFF_PCTS,
  type ExistingSource,
} from "./existing-source";
import {
  operatingHoursCount,
  dailyFromPeriodLoads,
  nightPctFromLoads,
  nightPctFromHours,
  type HourPeriod,
  type KwhUnit,
} from "./load-hours";
import {
  lvChoices,
  lvCatalogItem,
  lvBatOf,
  lvBatSizes,
  lvProtectionSwap,
  LV_BAT_LABELS,
  LV_SIZE_OF,
} from "./lv-battery";
import {
  hvCapacity,
  applyStorage,
  storageAvailable,
  STORAGE_GROUPS,
  STORAGE_LABELS,
} from "./storage";
import {
  offersExtras,
  extraBundles,
  withWizardGrounding,
  isExtraKey,
  MOUNT_PREFIX,
  type ExtraSel,
} from "./extra-bundles";
import { manualLines, manualDaily, panelWatt } from "./manual-system";
import { MED_DEVICES, sizeMedical, type MedDeviceKey, type MedGoal } from "./medical-sizing";

export const answerValueSchema = z.union([
  z.string().max(500),
  z.number().finite(),
  z.record(z.string().max(60), z.union([z.string().max(500), z.number().finite()])),
]);
export const quoteStateSchema = z.object({
  answers: z.array(z.object({ step: z.string().max(80), value: answerValueSchema })).max(80),
});
export const quoteRequestSchema = z.object({
  state: quoteStateSchema.default({ answers: [] }),
  action: z.enum(["answer", "back", "reset", "refresh"]).default("refresh"),
  value: answerValueSchema.optional(),
});
export type AnswerValue = z.infer<typeof answerValueSchema>;
export type QuoteState = z.infer<typeof quoteStateSchema>;
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
export type QuoteOption = {
  id: string;
  label: string;
  description?: string;
  selected?: boolean;
  disabled?: boolean;
};
export type QuoteField = {
  id: string;
  label: string;
  min?: number;
  max?: number;
  optional?: boolean;
  value?: number;
};
export type QuoteStep = {
  id: string;
  title: string;
  description?: string;
  options: QuoteOption[];
  fields: QuoteField[];
  multi?: boolean;
  terminal?: boolean;
};
export type QuoteResult = {
  state: QuoteState;
  step: QuoteStep;
  lines: Line[];
  daily: number;
  night: number;
  nightPct: number;
  type: "res" | "com";
  manual: boolean;
  notes: string;
  error?: string;
};
export type QuoteContext = {
  items: CatItem[];
  formulas: Formulas;
  price: number;
  hidden: readonly string[];
  editing?: boolean;
};
const opt = (id: string | number, label: string, description?: string): QuoteOption => ({
  id: String(id),
  label,
  ...(description ? { description } : {}),
});
const field = (id: string, label: string, min = 0, max = 1e9, optional = false): QuoteField => ({
  id,
  label,
  min,
  max,
  optional,
});
const numberOf = (v: AnswerValue | undefined, k?: string) =>
  Number(k && v && typeof v === "object" ? v[k] : v);
const usd = (n: number) => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const specs = (i: CatItem) => (Array.isArray(i.specs) ? i.specs.map(String) : []);
class Pending {
  constructor(public step: QuoteStep) {}
}

function evaluate(state: QuoteState, ctx: QuoteContext): QuoteResult {
  const used: QuoteState["answers"] = [];
  const hidden = new Set(ctx.editing ? [] : ctx.hidden);
  let cursor = 0;
  let lines: Line[] = [],
    need = 0,
    night = 0,
    pct = 50,
    type: "res" | "com" = "res",
    manual = false,
    notes = "";
  const items = ctx.items.filter((i) => i.active && i.kind === "item");
  const ask = (
    id: string,
    title: string,
    options: QuoteOption[] = [],
    fields: QuoteField[] = [],
    description?: string,
    multi = false,
  ): AnswerValue => {
    // Accept old visibility keys containing a checkmark, as the editor scanned selected choices.
    const visible = options.filter(
      (o) => !hidden.has(visId("b", o.label)) && !hidden.has(visId("b", "✓ " + o.label)),
    );
    const step: QuoteStep = {
      id,
      title,
      options: visible,
      fields,
      ...(description ? { description } : {}),
      ...(multi ? { multi } : {}),
    };
    if (hidden.has(visId("p", title)) && fields.length === 0 && multi)
      return Object.fromEntries(visible.filter((o) => o.id !== "continue").map((o) => [o.id, 1]));
    if (hidden.has(visId("p", title)) && fields.length === 0 && !multi) {
      const choice = pageChoice(
        visible.map((o) => ({ ...o, disabled: !!o.disabled })),
        hidden,
      );
      if (choice) return choice.id;
    }
    const answer = state.answers[cursor];
    if (!answer || answer.step !== id || !validValue(step, answer.value)) throw new Pending(step);
    used.push(answer);
    cursor++;
    return answer.value;
  };
  const numeric = (id: string, title: string, min = 0.000001, max = 1e9) =>
    numberOf(ask(id, title, [], [field("value", title, min, max)]));
  const periods = (id: string, title: string, loads: boolean): HourPeriod[] => {
    const v = ask(
      id,
      title,
      [],
      [
        field("from", "من الساعة (0–23)", 0, 23),
        field("to", "إلى الساعة (0–24)", 0, 24),
        ...(loads ? [field("kw", "حمل الفترة بالكيلووات", 0.000001)] : []),
        field("periods", "فترات إضافية: من-إلى أو من-إلى-الحمل؛ افصل بفاصلة", 0, 0, true),
      ],
    );
    if (typeof v !== "object") return [];
    const more = String(v["periods"] ?? "")
      .split(/[,،;]/)
      .filter((x) => x.trim())
      .map((x) => {
        const [from, to, kw] = x.trim().split(/[-/]/).map(Number);
        return { from: from ?? NaN, to: to ?? NaN, ...(loads ? { kw: kw ?? NaN } : {}) };
      });
    return [
      { from: Number(v["from"]), to: Number(v["to"]), ...(loads ? { kw: Number(v["kw"]) } : {}) },
      ...more,
    ];
  };
  const dayNight = (commercial: boolean) => {
    const value = ask(
      "night",
      "اختر نسبة الاستهلاك",
      [
        opt(30, "☀️ نهار 70٪ / ليل 30٪"),
        opt(50, "⚖️ نهار 50٪ / ليل 50٪"),
        opt(70, "🌙 نهار 30٪ / ليل 70٪"),
      ]
        .filter((o) => commercial || o.id !== "30")
        .concat(commercial ? [opt("hours", "🕒 حسب ساعات التشغيل")] : []),
    );
    if (value === "hours")
      return nightPctFromHours(periods("night-hours", "حدد فترات التشغيل", false));
    return ctx.formulas.night[Number(value) as 30 | 50 | 70];
  };
  const source = (): ExistingSource | null => {
    const s = ask("source", "ما هو مصدر الكهرباء الحالي لديك؟", [
      opt("prev", "لدي منظومة سابقة"),
      opt("gen", "لدي مولد أو كهرباء"),
      opt("none", "لا يوجد"),
    ]);
    if (s === "none") return null;
    if (s === "gen")
      return {
        kind: "gen",
        pct: Number(
          ask(
            "source-share",
            "كم تريد أن تستغني عن المولد أو الكهرباء؟",
            OFF_PCTS.map((n) =>
              opt(n, n === 100 ? "الاستغناء نهائياً (100٪)" : `الاستغناء بنسبة ${n}٪`),
            ),
          ),
        ),
      };
    const v = ask(
      "source-previous",
      "أدخل بيانات منظومتك السابقة",
      [],
      [
        field("panelW", "قدرة اللوح (واط)", 1),
        field("panels", "عدد الألواح", 1),
        field("invKw", "قدرة الإنفرتر (كيلو)", 0.01),
        field("invs", "عدد الإنفرترات", 1),
        field("batKwh", "سعة البطارية (ك.و.س)", 0, 1e9, true),
        field("bats", "عدد البطاريات", 0, 1e9, true),
      ],
    );
    return {
      kind: "prev",
      sys: {
        panelW: numberOf(v, "panelW"),
        panels: numberOf(v, "panels"),
        invKw: numberOf(v, "invKw"),
        invs: numberOf(v, "invs"),
        batKwh: numberOf(v, "batKwh") || 0,
        bats: numberOf(v, "bats") || 0,
      },
    };
  };
  const loadPreset = (p: Preset) => {
    const edited = ctx.formulas.mode === "ranges" ? ctx.formulas.presetItems[p.title] : undefined;
    const out =
      edited || !p.lines
        ? (edited ?? p.items).flatMap(([k, qty]) => {
            const i = items.find((i) => i.key === k);
            return i
              ? [
                  {
                    key: i.key,
                    name: i.name,
                    unit: i.unit,
                    price: Number(i.price ?? 0),
                    qty,
                    specs: specs(i),
                  },
                ]
              : [];
          })
        : p.lines.map((l) => {
            const k = catalogKeyFor(l),
              i = items.find((i) => i.key === k);
            return i
              ? {
                  ...l,
                  name: i.name,
                  unit: i.unit ?? l.unit,
                  price: Number(i.price ?? l.price),
                  specs: specs(i).length ? specs(i) : l.specs,
                }
              : { ...l };
          });
    if (!out.length)
      throw new Pending({
        id: "unavailable",
        title: "أصناف هذه المنظومة غير متوفرة في قائمة الأصناف",
        options: [],
        fields: [],
      });
    lines = applyAutoRules(
      applyEquations(out, items, catalogKeyFor, ctx.formulas, type),
      items,
      catalogKeyFor,
      type,
    );
  };
  try {
    const sys = String(
      ask(
        "system",
        "اختر نوع النظام:",
        SYS_PICK.map((s) => opt(s.k, s.label)),
      ),
    ) as SysKey;
    if (isSoon(sys)) {
      const s = soonNotice(sys);
      throw new Pending({
        id: "soon",
        title: s.title,
        description: s.status + "\n" + s.body,
        options: [],
        fields: [],
      });
    }
    type = sys === "res" ? "res" : "com";
    let method: ComMethod = "bill",
      value = 0,
      unit: KwhUnit = "month",
      hr: HourPeriod[] = [],
      prev: ExistingSource | null = null;
    let medLoad = 0;
    if (sys === "med") {
      ask(
        "med-facility",
        "نوع المنشأة:",
        ["مستشفى", "مركز أشعة", "عيادة"].map((x) => opt(x, x)),
      );
      const counts = ask(
        "med-devices",
        "اختر أجهزة الأشعة وعددها:",
        [],
        MED_DEVICES.map((d) => field(d.k, d.label, 0, 100, true)),
      ) as Partial<Record<MedDeviceKey, number>>;
      const hours = ask(
        "med-hours",
        "ساعات تشغيل كل جهاز يومياً:",
        [],
        MED_DEVICES.filter((d) => (counts[d.k] ?? 0) > 0).map((d) => ({
          ...field(d.k, d.label, 0, 24),
          value: ctx.formulas.medical.devices[d.k].hours,
        })),
      ) as Partial<Record<MedDeviceKey, number>>;
      const s = ask("med-source", "مصدر الكهرباء الحالي:", [
        opt("grid", "كهرباء حكومية"),
        opt("gen", "مولد"),
        opt("none", "لا يوجد"),
      ]);
      const outage = s === "none" ? 24 : numeric("med-outage", "كم ساعة انقطاع يومياً؟", 0, 24);
      const goal =
        s === "none"
          ? "full"
          : (String(
              ask("med-goal", "هدف المنظومة:", [
                opt("protect", "🛡️ حماية فقط — بطاريات تمنع الانقطاع المفاجئ"),
                opt("partial", "⚖️ تشغيل جزئي بالطاقة الشمسية مع الشبكة/المولد"),
                opt("full", "☀️ تشغيل كامل بالطاقة الشمسية"),
              ]),
            ) as MedGoal);
      const extra = numeric(
        "med-extra",
        "أحمال إضافية (تكييف غرفة الجهاز، إضاءة، أجهزة مساندة) بالكيلووات — اختياري:",
        0,
      );
      const r = sizeMedical(
        { counts, hours, extraKw: extra, outageHours: outage, goal },
        ctx.formulas.medical,
      );
      ask(
        "med-summary",
        "ملخص الاحتياج:",
        [opt("continue", "متابعة لعرض السعر")],
        [],
        `أقصى حمل: ${r.peakKw} kW — الإنفرتر المقترح ≥ ${r.inverterKw} kW\nالاستهلاك اليومي: ${r.dailyKwh} kWh\nطاقة البطاريات للانقطاع: ${r.backupKwh} kWh`,
      );
      method = "kwh";
      unit = "day";
      medLoad = r.inverterKw;
      value = numeric("value", "كم استهلاكك اليومي بالكيلووات؟");
    } else if (type === "com") {
      const m = ask("method", "ما متوسط استهلاكك للطاقة؟", [
        opt("bill", "فاتورة شهرية (ريال)"),
        opt("kwh", "استهلاك (كيلووات)"),
        opt("diesel", "استهلاك الديزل (لتر)"),
        opt("manual", "إدخال المنظومة"),
      ]);
      if (m === "manual") {
        manual = true;
        const sel = (cat: string, title: string) => {
          const k = String(
            ask(
              "manual-" + cat,
              title,
              items.filter((i) => i.category === cat).map((i) => opt(i.key, i.name)),
            ),
          );
          const qty = numeric("manual-" + cat + "-qty", "العدد", 1, 1e6);
          return { key: k, qty };
        };
        const panel = sel("panels", "اختر اللوح:"),
          inverter = sel("inverters", "اختر الإنفرتر:");
        const bat = ask("manual-battery", "هل توجد بطاريات؟", [
          opt("yes", "مع بطاريات"),
          opt("no", "بدون بطاريات"),
        ]);
        const battery = bat === "yes" ? sel("batteries", "اختر البطارية:") : null;
        prev = source();
        notes = describeSource(prev);
        need = manualDaily(
          panel.qty,
          panelWatt(items.find((i) => i.key === panel.key)?.name ?? "", ctx.formulas.panelW),
          ctx.formulas.sun,
        );
        loadPreset({
          type,
          group: "",
          title: "منظومة مُدخلة",
          items: manualLines({ panel, inverter, battery }),
        });
      } else {
        method = String(m) as ComMethod;
        if (method === "kwh")
          unit = String(
            ask("unit", "حدد وحدة الاستهلاك:", [
              opt("month", "شهري (ك.و/شهر)"),
              opt("day", "يومي (ك.و/يوم)"),
              opt("hour", "بالساعة (ك.و حمل)"),
            ]),
          ) as KwhUnit;
        if (unit === "hour") {
          hr = periods("value-hours", "حدد فترات التشغيل وحمل كل فترة بالكيلووات", true);
          value = dailyFromPeriodLoads(hr) / operatingHoursCount(hr);
        } else
          value = numeric(
            "value",
            method === "bill"
              ? "كم تدفع الفاتورة الشهرية بالريال اليمني؟"
              : method === "diesel"
                ? "كم لتر ديزل تستهلك شهرياً؟"
                : unit === "day"
                  ? "كم استهلاكك اليومي بالكيلووات؟"
                  : "كم استهلاكك الشهري بالكيلووات؟",
          );
      }
    } else value = numeric("value", "كم تدفع الفاتورة الشهرية بالريال اليمني؟");
    if (!manual) {
      if (type === "com") {
        prev = source();
        notes = describeSource(prev);
      }
      const raw = dailyNeed(type, method, value, ctx.price, unit, operatingHoursCount(hr));
      need = type === "com" ? adjustNeed(raw, prev, ctx.formulas.sun) : raw;
      if (!(need > 0.01))
        throw new Pending({
          id: "covered",
          title: "منظومتك الحالية تكفي احتياجك — يُحوّل للموظف المختص للتوسعة",
          options: [],
          fields: [],
        });
      const adjusted = (value * need) / raw;
      const opts =
        type === "res"
          ? optionsForResBill(adjusted, ctx.price)
          : optionsForCom(method, adjusted, ctx.price, unit, operatingHoursCount(hr));
      const first = opts[0],
        equation = !!first && ctx.formulas.mode === "eq" && eqEligible(first);
      const late = type === "res" && equation;
      if (!late) pct = unit === "hour" ? nightPctFromLoads(hr) : dayNight(type === "com");
      if (equation && first) {
        const voltage =
          type === "com"
            ? exceedsLvNightLimit(need, pct, ctx.formulas)
              ? "hv"
              : String(
                  ask("voltage", "ما نوع نظام التشغيل والبطاريات المطلوب لمنظومتك؟", [
                    opt("hv", "⚡ 1 — نظام جهد عالي (High Voltage - HV)"),
                    opt("lv", "🔹 2 — نظام جهد منخفض (Low Voltage - 48V)"),
                  ]),
                )
            : "lv";
        const mode = ask("inverter-mode", "كيف تحب نحدد الإنفرتر؟", [
          opt("load", "⚡ أقصى حمل تشغيلي (تكتب الكيلووات)"),
          opt("pick", "🔧 اختيار الإنفرتر بنفسك"),
        ]);
        const load =
          mode === "load"
            ? numeric("load", "أدخل حمل الذروة (kW) لتحديد قدرة الإنفرتر المناسب:")
            : 0;
        const three =
          type === "com" ||
          (first.type === "com" && templateOf(first).some(([k]) => /_3P/.test(k)));
        const all = (
          mode === "load"
            ? inverterOptionsForLoad(items, need, load, three, ctx.formulas, voltage === "hv")
            : inverterOptions(items, need, three, ctx.formulas, voltage === "hv")
        ).filter((o) => type === "com" || RES_INV_KEY.test(o.key));
        if (!all.length)
          throw new Pending({
            id: "unavailable",
            title:
              "لا يوجد إنفرتر مناسب بهذا النوع لهذا الاستهلاك — اختر النوع الآخر أو يُحوّل للموظف المختص",
            options: [],
            fields: [],
          });
        const brands = [...new Set(all.map((o) => brandOf(o.key)))];
        const brand =
          brands.length > 1
            ? String(
                ask(
                  "inverter-brand",
                  "اختر ماركة الإنفرتر:",
                  brands.map((b) => opt(b, BRAND_LABEL[b] ?? b)),
                ),
              )
            : brands[0];
        const groups = groupBySize(all.filter((o) => brandOf(o.key) === brand));
        const key = String(
          ask(
            "inverter",
            "اختر الإنفرتر:",
            groups.map((g) => {
              const p = g.brands[0]!;
              return opt(
                p.key,
                `${p.units > 1 ? `${p.units} × ` : ""}${p.kw}kw إنفرتر ${p.hv ? "هاي فولتج" : p.three ? "ثري فاز" : "سنجل فاز"}`,
                `${usd(p.price)} للوحدة — الإجمالي ${usd(p.cost)}`,
              );
            }),
          ),
        );
        const pick = all.find((p) => p.key === key)!;
        if (late) pct = dayNight(false);
        const batPct = type === "com" ? adjustNightPct(need, pct, prev) : pct;
        night = (need * batPct) / 100;
        loadPreset({
          type,
          group: "",
          title: `${pick.units > 1 ? `${pick.units}× ` : ""}${pick.kw} كيلو`,
          items: buildSystem(templateOf(first), items, need, batPct, pick, ctx.formulas),
        });
      } else {
        const choices = inverterChoices(opts);
        let chosen = first;
        if (choices.length) {
          const kw = Number(
            ask(
              "preset-inverter",
              "اختر قدرة الإنفرتر:",
              choices.map((c) => opt(c.kw, `${c.kw} كيلو`)),
            ),
          );
          const c = choices.find((c) => c.kw === kw)!;
          chosen =
            c.single && c.three
              ? ask("preset-phase", `إنفرتر ${c.kw} كيلو — سنجل أو ثري فاز؟`, [
                  opt("single", "سنجل فاز"),
                  opt("three", "ثري فاز"),
                ]) === "single"
                ? c.single
                : c.three
              : (c.single ?? c.three);
        }
        const t = tiersDayNight(tiersFrom(chosen ? [chosen] : []), 50, need, pct);
        if (!t)
          throw new Pending({
            id: "unavailable",
            title: "لا توجد منظومة مناسبة — يُحوّل للموظف المختص",
            options: [],
            fields: [],
          });
        night = (need * pct) / 100;
        loadPreset(t.rec);
      }
      const cap = hvCapacity(lines, items, ctx.formulas);
      if (cap > 0) {
        const groups = STORAGE_GROUPS.map((g) => ({
          ...g,
          opts: g.opts.filter((c) => storageAvailable(c, night || cap, ctx.formulas)),
        })).filter((g) => g.opts.length);
        const group = String(
          ask(
            "storage-group",
            "اختر نظام تخزين الطاقة:",
            groups.map((g) => opt(g.g, g.label)),
          ),
        );
        const g = groups.find((g) => g.g === group)!;
        const selectedId =
          g.opts.length === 1 || g.g === "bat"
            ? g.opts[0]!
            : String(
                ask(
                  "storage",
                  "اختر نظام تخزين الطاقة:",
                  g.opts.map((c) => opt(c, STORAGE_LABELS[c])),
                ),
              );
        const selected = g.opts.find((c) => c === selectedId)!;
        lines = applyStorage(lines, selected, items, ctx.formulas, night || undefined);
      } else {
        const sizing =
          night > 0 && lines.some((l) => /^INV_[A-Z]+_(8|12|16|20)K_(1P|3P)$/.test(l.key))
            ? lvBatSizes(night, ctx.formulas.dod)
            : null;
        const b = lvChoices(lines, items, sizing?.sizes);
        if (b) {
          const val = String(
            ask(
              "battery",
              "اختر نوع البطارية:",
              b.opts.map((o) => opt(o, LV_BAT_LABELS[o])),
            ),
          );
          const o = b.opts.find((o) => o === val)!,
            r = lvCatalogItem(o, items);
          if (r)
            lines = lines.map((l) =>
              lvBatOf(l.key, l.name)
                ? {
                    ...l,
                    key: r.key,
                    name: r.name,
                    unit: r.unit ?? l.unit,
                    price: Number(r.price ?? 0),
                    specs: specs(r),
                    qty:
                      sizing && LV_SIZE_OF[lvBatOf(l.key, l.name)!] !== LV_SIZE_OF[o]
                        ? sizing.count[LV_SIZE_OF[o]]
                        : l.qty,
                  }
                : l,
            );
          const swap = lvProtectionSwap(lines, o);
          const replacement = swap ? items.find((i) => i.key === swap.to) : null;
          if (swap && replacement)
            lines = lines.map((l) =>
              l.key === swap.from
                ? {
                    key: replacement.key,
                    name: replacement.name,
                    unit: replacement.unit,
                    price: Number(replacement.price ?? 0),
                    qty: 1,
                    specs: specs(replacement),
                  }
                : l,
            );
        }
      }
    }
    if (offersExtras(lines)) {
      const base = lines.filter((l) => !isExtraKey(l.key, items));
      const inv = base
        .filter((l) => /^INV_.*_HV$/.test(l.key))
        .map((l) => ({ key: l.key, qty: l.qty }));
      const grid =
        ctx.formulas.gridPanel && inv.reduce((n, l) => n + l.qty, 0) >= 2
          ? pickGridPanel(items, inv, ctx.formulas).item
          : undefined;
      const mounts = items.filter((i) => i.key.startsWith(MOUNT_PREFIX));
      const v = ask(
        "extras",
        "هل تريد إضافة هذه البنود إلى عرض السعر؟",
        [
          opt("lp", "بند مانعات الصواعق (اختياري)"),
          ...(grid ? [opt("grid", "لوحة توزيع المولد او الشبكة(اختياري)")] : []),
          ...(mounts.length ? [opt("mount", "بند قواعد الألواح (اختياري)")] : []),
          opt("continue", "متابعة"),
        ],
        [],
        undefined,
        true,
      );
      const selected = typeof v === "object" ? v : {};
      const mount = selected["mount"]
        ? mounts.length > 1
          ? String(
              ask(
                "mount",
                "اختر نوع القاعدة (السعر للوح الواحد):",
                mounts.map((i) => opt(i.key, i.name, usd(Number(i.price ?? 0)))),
              ),
            )
          : (mounts[0]?.key ?? null)
        : null;
      const extras: ExtraSel = { gnd: true, lp: !!selected["lp"], grid: !!selected["grid"], mount };
      lines = [
        ...base,
        ...extraBundles(
          extras,
          base.reduce((n, l) => n + (/^INV_/.test(l.key) ? l.qty : 0), 0),
          base.reduce(
            (n, l) => n + (items.find((i) => i.key === l.key)?.category === "panels" ? l.qty : 0),
            0,
          ),
          items,
          grid,
        ),
      ];
    }
    lines = orderLines(
      withWizardGrounding(lines, true, items),
      (l) => items.find((i) => i.key === l.key)?.category,
    );
    throw new Pending({
      id: "result",
      title: "ملف المنظومة",
      options: customerResultActions(
        !!specFromLines(
          lines.map((l) => ({ ...l, category: items.find((i) => i.key === l.key)?.category })),
        ),
      ).filter((o) => !hidden.has(visId("b", o.label))),
      fields: [],
      terminal: true,
    });
  } catch (e) {
    if (!(e instanceof Pending)) throw e;
    return {
      state: { answers: used },
      step: e.step,
      lines,
      daily: need,
      night,
      nightPct: pct,
      type,
      manual,
      notes,
    };
  }
}

function validValue(step: QuoteStep, value: AnswerValue): boolean {
  if (step.multi)
    return (
      typeof value === "object" &&
      Object.keys(value).every((k) => step.options.some((o) => o.id === k && k !== "continue")) &&
      Object.values(value).every((v) => v === 0 || v === 1)
    );
  if (step.fields.length) {
    if (step.fields.length === 1) {
      const n = Number(value);
      const f = step.fields[0]!;
      return Number.isFinite(n) && n >= (f.min ?? 0) && n <= (f.max ?? 1e9);
    }
    if (typeof value !== "object") return false;
    if (
      !step.fields.every(
        (f) =>
          f.id === "periods" ||
          (f.optional && value[f.id] == null) ||
          (Number.isFinite(Number(value[f.id])) &&
            Number(value[f.id]) >= (f.min ?? 0) &&
            Number(value[f.id]) <= (f.max ?? 1e9)),
      )
    )
      return false;
    if (step.id === "med-devices" && !Object.values(value).some((n) => Number(n) > 0)) return false;
    if (step.id.endsWith("hours")) {
      const entries = [
        `${value["from"]}-${value["to"]}${step.id === "value-hours" ? `-${value["kw"]}` : ""}`,
        ...String(value["periods"] ?? "")
          .split(/[,،;]/)
          .filter((x) => x.trim()),
      ];
      return entries.every((x) => {
        const [a, b, k] = x.split(/[-/]/).map(Number);
        return (
          a != null &&
          b != null &&
          Number.isInteger(a) &&
          Number.isInteger(b) &&
          a >= 0 &&
          a <= 23 &&
          b >= 0 &&
          b <= 24 &&
          a !== b &&
          (step.id !== "value-hours" || (k != null && Number.isFinite(k) && k > 0))
        );
      });
    }
    return true;
  }
  return step.options.some((o) => !o.disabled && o.id === String(value));
}

export function customerQuote(request: QuoteRequest, ctx: QuoteContext): QuoteResult {
  // Legacy preset selectors use F. Scope it synchronously; no async work or shared-request leakage.
  const previous = { ...F };
  Object.assign(F, ctx.formulas);
  try {
    let state = request.action === "reset" ? { answers: [] } : request.state;
    if (request.action === "back") state = { answers: state.answers.slice(0, -1) };
    let result = evaluate(state, ctx);
    if (request.action === "answer" && request.value !== undefined && !result.step.terminal) {
      if (!validValue(result.step, request.value))
        return { ...result, error: "أدخل قيمة صحيحة أو اختر أحد الخيارات المتاحة" };
      result = evaluate(
        { answers: [...result.state.answers, { step: result.step.id, value: request.value }] },
        ctx,
      );
    }
    return result;
  } finally {
    Object.assign(F, previous);
  }
}
