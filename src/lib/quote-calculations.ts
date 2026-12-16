import { BOT_PRESETS } from "./bot-presets";
import { F, comKey } from "./formulas";
import { dailyFromInput, type KwhUnit } from "./load-hours";
export type Line = {
  key: string;
  name: string;
  unit: string | null;
  price: number;
  qty: number;
  specs: string[];
  auto?: boolean;
};
export type Preset = {
  type?: "res" | "com";
  group: string;
  title: string;
  items: [string, number][];
  lines?: Line[];
  panels?: number;
  pw?: number;
};
// All ready-made systems come verbatim from the bot (names, specs, quantities, prices) — see bot-presets.ts.
export const PRESETS: Preset[] = BOT_PRESETS.map((p) => ({ ...p }));

// Links each bot line to its catalog item so ready-made systems always use live catalog prices.
export const catalogKeyFor = (l: {
  name: string;
  price: number;
  specs: string[];
}): string | null => {
  const t = l.name + " " + l.specs.slice(0, 2).join(" ");
  const has = (s: string) => t.includes(s);
  if (has("595")) return "PV_SUNTECH_595";
  if (has("720")) return "PV_SUNTECH_720";
  if (has("ليو باور 1.6")) return "INV_LIPOWER_1_6K";
  if (has("ليو باور 6.2")) return "INV_LIPOWER_6_2K";
  if (has("RV12100")) return "BAT_RV12100";
  if (has("RV12200")) return "BAT_RV12200";
  if (has("NeoPower 4")) return "BAT_HEROEE_4K";
  if (has("UF5000")) return "BAT_UF5000";
  if (has("Fidus")) return "BAT_FIDUS_16K";
  if (has("HeroEE 16")) return "BAT_HITHIUM_16K_LV";
  for (const [m, k] of [
    ["SUN-8K-SG02LP1", "INV_DEYE_8K_1P"],
    ["SUN-12K-SG01LP1", "INV_DEYE_12K_1P"],
    ["SUN-16K-SG01LP1", "INV_DEYE_16K_1P"],
    ["SUN-12K-SG04LP3", "INV_DEYE_12K_3P"],
    ["SUN-16K-SG05LP3", "INV_DEYE_16K_3P"],
    ["SUN-20K-SG05LP3", "INV_DEYE_20K_3P"],
  ] as const)
    if (has(m)) return k;
  if (has("استند 100 أمبير")) return "STAND_100A";
  if (has("استند 200 أمبير")) return "STAND_200A";
  if (has("استند 314 أمبير")) return "STAND_314A";
  if (has("استند منظومة ليثيوم 6")) return "STAND_LITHIUM_6K";
  if (has("MC4")) return "mc4_connector";
  if (has("10 مم") && has("كابل")) return "cable_cu_1500v_10mm";
  if (has("6 مم") && has("كابل")) return "cable_cu_1500v_6mm";
  if (has("صندوق حماية - تيار مستمر") && l.price === 80) return "DCBOX_1000_2";
  if (has("صندوق حماية - تيار مستمر") && l.price === 45) return "DCBOX_1000_4_45";
  if (has("صندوق حماية - تيار مستمر") && l.price === 120) return "DCBOX_1000_4_PRO";
  if (has("سنجل فاز") && has("لوحة حماية") && (l.price === 35 || has("2P-63AH"))) return "ac_01";
  if (has("4P-63AH")) return "ac_03";
  if (has("4P-100AH")) return "ac_04";
  return null;
};

// Commercial presets copied from real bot quotes (exact items and quantities). Cable is always 1 m = price per metre.
type Store = {
  dc: [string, number][];
  hv?: number;
  ctrl?: number;
  ebc?: number;
  bdc?: number;
  other?: [string, number][];
};
const com = (
  inv: string,
  invQty: number,
  ac: string,
  pv: number,
  mc4: number,
  s: Store,
): [string, number][] => [
  ["PV_SUNTECH_720", pv],
  [inv, invQty],
  ...(s.hv ? [["BAT_HITHIUM_16K_HV", s.hv] as [string, number]] : []),
  ...(s.other ?? []),
  ...s.dc,
  [ac, 1],
  ...(s.ctrl ? [["ctrl_hithium_hv16", s.ctrl] as [string, number]] : []),
  ...(s.ebc ? [["ctrl_hithium_hv16_ebc", s.ebc] as [string, number]] : []),
  ...(s.bdc ? [["bat_protect_dc1500_250a", s.bdc] as [string, number]] : []),
  ["mc4_connector", mc4],
  ["cable_cu_1500v_10mm", 1],
];
const S50 = "INV_SOLIS_50K_3P_HV",
  S80 = "INV_SOLIS_80K_3P_HV",
  S125 = "INV_SOLIS_125K_3P_HV";
// HV systems = bot BIG_ROWS (kW, inverters, row, panels, DC lines, battery options) — 1:1 so app, ranges screen and bot share keys.
const BIG_ROWS: [number, number, number, number, number, number][] = [
  [50, 1, 1, 75, 6, 4],
  [50, 1, 2, 90, 6, 6],
  [50, 1, 3, 105, 8, 8],
  [50, 1, 4, 120, 8, 11],
  [50, 2, 1, 150, 10, 8],
  [50, 2, 2, 180, 12, 12],
  [50, 2, 3, 210, 14, 16],
  [50, 2, 4, 240, 16, 22],
  [50, 3, 1, 225, 16, 12],
  [50, 3, 2, 270, 18, 18],
  [50, 3, 3, 315, 22, 24],
  [50, 3, 4, 360, 24, 33],
  [50, 4, 1, 300, 20, 16],
  [50, 4, 2, 360, 24, 24],
  [50, 4, 3, 420, 28, 32],
  [50, 4, 4, 480, 32, 44],
  [50, 5, 1, 375, 26, 20],
  [50, 5, 2, 450, 30, 30],
  [50, 5, 3, 525, 36, 40],
  [50, 5, 4, 600, 40, 55],
  [80, 1, 1, 153, 10, 12],
  [80, 1, 2, 187, 12, 14],
  [80, 1, 3, 204, 12, 18],
  [80, 2, 1, 306, 18, 24],
  [80, 2, 2, 374, 22, 28],
  [80, 2, 3, 408, 24, 36],
  [80, 3, 1, 459, 28, 36],
  [80, 3, 2, 561, 34, 42],
  [80, 3, 3, 612, 36, 54],
  [80, 4, 1, 612, 36, 48],
  [80, 4, 2, 748, 44, 56],
  [80, 4, 3, 816, 48, 72],
  [80, 5, 1, 765, 46, 60],
  [80, 5, 2, 935, 56, 70],
  [80, 5, 3, 1020, 60, 90],
  [125, 1, 1, 221, 14, 12],
  [125, 1, 2, 255, 16, 14],
  [125, 1, 3, 289, 18, 16],
  [125, 1, 4, 323, 20, 18],
  [125, 2, 1, 442, 26, 24],
  [125, 2, 2, 510, 30, 28],
  [125, 2, 3, 578, 34, 32],
  [125, 2, 4, 646, 38, 36],
  [125, 3, 1, 663, 40, 36],
  [125, 3, 2, 765, 46, 42],
  [125, 3, 3, 867, 52, 48],
  [125, 3, 4, 969, 58, 54],
  [125, 4, 1, 884, 52, 48],
  [125, 4, 2, 1020, 60, 56],
  [125, 4, 3, 1156, 68, 64],
  [125, 4, 4, 1292, 76, 72],
  [125, 5, 1, 1105, 66, 60],
  [125, 5, 2, 1275, 76, 70],
  [125, 5, 3, 1445, 86, 80],
  [125, 5, 4, 1615, 96, 90],
];
const BIG_INV: Record<number, [string, number, number]> = {
  50: [S50, 15, 5],
  80: [S80, 17, 10],
  125: [S125, 17, 15],
};
export const bigGroup = (kw: number, n: number) => `منظومات تجارية ${kw} كيلو · ${n} إنفرتر`;
const COMMERCIAL: Preset[] = [
  ...BIG_ROWS.map(([kw, n, , pv, dc, hv]): Preset => {
    const [inv, str, ac0] = BIG_INV[kw]!,
      c = Math.ceil(hv / 12);
    return {
      type: "com",
      group: bigGroup(kw, n),
      title: `${n > 1 ? n + "× " : ""}${kw} كيلو · ${pv} لوح · ${hv} بطارية هيثيوم (${hv * 16} كيلو)`,
      items: com(inv, n, `ac_${String(ac0 + n - 1).padStart(2, "0")}`, pv, Math.ceil(pv / str), {
        dc: [["DCBOX_1500_10", Math.ceil(dc / 10)]],
        hv,
        ctrl: c,
        ebc: hv > 4 ? c : 0,
        bdc: c,
      }),
    };
  }),
  {
    type: "com",
    group: bigGroup(50, 2),
    title: "2× 50 كيلو · 180 لوح · كبينة بايلونتك 313 كيلو",
    items: com(S50, 2, "ac_06", 180, 12, {
      dc: [["DCBOX_1500_6", 2]],
      other: [["CAB_PYLON_313", 1]],
    }),
  },
  {
    type: "com",
    group: bigGroup(50, 2),
    title: "2× 50 كيلو · 180 لوح · 13 بطارية بايلونتك M5",
    items: com(S50, 2, "ac_06", 180, 12, {
      dc: [["DCBOX_1500_6", 2]],
      other: [
        ["BAT_PYLON_M5_15_68K", 13],
        ["KIT_M5", 1],
        ["RACK_M5_16", 1],
        ["CTRL_M5", 1],
      ],
    }),
  },
];
PRESETS.push(...COMMERCIAL);
// Bot formulas (State Machine), fed with daily kWh directly (no ÷30):
// production = panels × panel W × 5 / 1000.
// Ranges mode: an edited commercial range (F.comRanges, same key as the bot's ACTES_COM_RANGES) replaces it.
export const panelsOf = (p: Preset) =>
  p.panels ?? Number((p.title.match(/(\d+) لوح/) ?? [])[1] ?? 0);
// Original items of a ready-made system as [catalog key, qty]; bot lines are linked to catalog keys.
export const defaultPresetItems = (p: Preset): [string, number][] =>
  p.lines ? p.lines.map((l) => [catalogKeyFor(l) ?? l.key, l.qty] as [string, number]) : p.items;
export const comKeyOf = (p: Preset) =>
  comKey(
    Number((p.group.match(/(\d+(?:\.\d+)?) كيلو/) ?? [])[1] ?? 0),
    /3 فاز|منظومات تجارية/.test(p.group),
    panelsOf(p),
  );
export const dailyProduction = (p: Preset) => {
  if (p.type === "com" && F.mode === "ranges") {
    const r = F.comRanges[comKeyOf(p)];
    if (r && r > 0) return r;
  }
  return p.panels
    ? (p.panels * (p.pw ?? 720) * F.sun) / 1000
    : (p.items.reduce(
        (s, [k, q]) =>
          s + (k === "PV_SUNTECH_595" ? q * 595 : k === "PV_SUNTECH_720" ? q * 720 : 0),
        0,
      ) *
        F.sun) /
        1000;
};
// ===== Exact copy of the WhatsApp bot selection rules (State Machine) =====
// Residential: bot RES_TABLE "range" values (Excel), in the same order as the residential presets.
// Preset #6 (6.2 kW, 4 panels) is bot r6 AND r7 (identical systems), so it carries both ranges.

const RES_LIST = PRESETS.filter((p) => p.type !== "com");
export const RES_MAX_DAILY = 106.9;
const resMax = () => Math.max(...F.resRanges.flat());
export const DEFAULT_KWH_PRICE = 290;
const E = 0.0001;
export const RES_MIN_COVER = 0.9;
// resNearest: closest range; 8/12 kW never below the need; equal distances are all returned (bot tie buttons).
export const resOptions = (need: number): Preset[] => {
  let best: number | null = null;
  let out: Preset[] = [];
  const big = (p: Preset) => /^إنفرتر (8|12) /.test(p.group);
  const smallMax = Math.max(
    0,
    ...RES_LIST.flatMap((p, i) => (big(p) ? [] : (F.resRanges[i] ?? []))),
  );
  RES_LIST.forEach((p, i) => {
    for (const range of F.resRanges[i] ?? []) {
      // 8/12 kW: allowed down to 90% coverage (e.g. 9 panels on one string); smaller inverters never once the need exceeds their largest range.
      if (big(p) && range < need * RES_MIN_COVER - E) continue;
      if (!big(p) && need > smallMax + E) continue;
      const d = Math.abs(range - need);
      if (best === null || d < best - E) {
        best = d;
        out = [p];
      } else if (Math.abs(d - best) <= E && !out.includes(p)) out.push(p);
    }
  });
  return out;
};
// Commercial: comInvOptions (inverter sizes whose max output covers the need; small 8–20 kW first, else big)
// then comLookup per size/phase: smallest system whose daily output >= need.
const COM_LIST = PRESETS.filter((p) => p.type === "com");
const kwOf = (p: Preset) => Number((p.group.match(/(\d+(?:\.\d+)?) كيلو/) ?? [])[1] ?? 0);
const COM_SMALL = [8, 12, 16, 20];
export const comOptions = (need: number): Preset[] => {
  const maxDaily = (kw: number) =>
    Math.max(0, ...COM_LIST.filter((p) => kwOf(p) === kw).map(dailyProduction));
  const kws = [...new Set(COM_LIST.map(kwOf))];
  const small = kws.filter((k) => COM_SMALL.includes(k));
  const big = kws.filter((k) => !COM_SMALL.includes(k));
  const smallMax = Math.max(0, ...small.map(maxDaily));
  let use = need <= smallMax && small.length ? small : big;
  if (!use.length) use = small;
  use = use.filter((k) => maxDaily(k) >= need - E).sort((a, b) => a - b);
  const out: Preset[] = [];
  for (const kw of use) {
    const groups = [...new Set(COM_LIST.filter((p) => kwOf(p) === kw).map((p) => p.group))];
    for (const g of groups) {
      const pick = COM_LIST.filter((p) => p.group === g)
        .sort((a, b) => dailyProduction(a) - dailyProduction(b))
        .find((p) => dailyProduction(p) >= need - E);
      if (pick) out.push(pick);
    }
  }
  return out;
};
// Bot entry paths. Residential bill → need = bill ÷ price ÷ 26; above the largest home range → commercial.
export const optionsForResBill = (bill: number, price = DEFAULT_KWH_PRICE): Preset[] => {
  const need = bill / price / F.days;
  return need > resMax() + E ? comOptions(need) : resOptions(need);
};
export type ComMethod = "bill" | "kwh" | "diesel";
// Commercial (com_1 bill / com_2 kWh per month / com_3 diesel litres ÷ 0.27) → kWh/month ÷ 26.
export const optionsForCom = (
  m: ComMethod,
  v: number,
  price = DEFAULT_KWH_PRICE,
  unit: KwhUnit = "month",
  hours = 0,
): Preset[] => {
  const need = dailyNeed("com", m, v, price, unit, hours);
  // Live bot: a commercial need that fits the home range is treated exactly as residential.
  return need <= resMax() + E ? resOptions(need) : comOptions(need);
};

// Three choices (app + bot): one size smaller / the right system / one size larger.
// Size order: home systems as listed, then business systems by daily production.
const SIZE_ORDER: Preset[] = [
  ...RES_LIST,
  ...[...COM_LIST].sort((a, b) => dailyProduction(a) - dailyProduction(b)),
];
export type Tiers = { low?: Preset | undefined; rec: Preset; high?: Preset | undefined };
// Less/more stay on the SAME inverter (size + phase) as the recommended system; a missing side is simply
// omitted. Home 1.6 kW and 6.2 kW systems skip the choice entirely (recommended only).
export const NO_TIER_RES = /^إنفرتر (1\.6|6\.2) /;
export const tiersFrom = (opts: Preset[]): Tiers | null => {
  if (!opts.length) return null;
  const rec = opts[0]!;
  if (rec.type !== "com" && NO_TIER_RES.test(rec.group)) return { rec };
  const skip = new Set(opts.map(dailyProduction));
  const r = dailyProduction(rec);
  const fam = PRESETS.filter(
    (p) =>
      p.group === rec.group &&
      (p.type ?? "res") === (rec.type ?? "res") &&
      !skip.has(dailyProduction(p)),
  ).sort((a, b) => dailyProduction(a) - dailyProduction(b));
  return {
    low: [...fam].reverse().find((p) => dailyProduction(p) < r),
    rec,
    high: fam.find((p) => dailyProduction(p) > r),
  };
};
void SIZE_ORDER;
// Day/night usage (same as bot ACTES_DAY_NIGHT): night 70% → same inverter, next system with more battery;
// day 70% → next with less battery; 50/50 → unchanged. Then less/more are rebuilt around the new pick.
export type DayNight = 30 | 50 | 70;
export const batteryOf = (p: Preset) =>
  Number(
    (p.title.match(/\((\d+(?:\.\d+)?) كيلو\)/) ??
      p.title.match(/(?:بطارية|بايلونتك) ([\d.]+)/) ??
      [])[1] ?? 0,
  );
// Usable share of battery capacity used to check if it covers the night consumption.
export const BATTERY_USABLE = 0.85; // default; live value is F.dod
// need = daily kWh. Night 70%: keep the system if its battery covers need×70%, else the next system with
// more battery that covers it (largest if none). Day 70%: smaller battery only if it still covers need×30%.
export const shiftDayNight = (
  rec: Preset,
  night: DayNight,
  need?: number,
  nightPctOverride?: number,
): Preset => {
  const pct = nightPctOverride ?? F.night[night];
  if (nightPctOverride == null ? night === 50 : Math.abs(pct - 50) < 0.5) return rec;
  const fam = PRESETS.filter(
    (p) => p.group === rec.group && (p.type ?? "res") === (rec.type ?? "res"),
  );
  const more = nightPctOverride == null ? night === 70 : pct > 50,
    b = batteryOf(rec);
  let cands: Preset[];
  if (rec.type !== "com") {
    const i = fam.indexOf(rec);
    cands = (more ? fam.slice(i + 1) : fam.slice(0, i).reverse()).filter(
      (p) => p.title !== rec.title,
    );
  } else {
    const d = dailyProduction(rec);
    cands = [...fam]
      .sort((x, y) => dailyProduction(x) - dailyProduction(y))
      .filter((p) => dailyProduction(p) >= d - E && (more ? batteryOf(p) > b : batteryOf(p) < b));
  }
  if (need == null || !(need > 0)) return cands[0] ?? rec;
  const nightNeed = (need * pct) / 100;
  const covers = (p: Preset) => batteryOf(p) * F.dod >= nightNeed - E;
  if (more) {
    if (covers(rec)) return rec;
    const up = [...cands].sort((x, y) => batteryOf(x) - batteryOf(y));
    return up.find(covers) ?? up[up.length - 1] ?? rec;
  }
  const down = cands.filter(covers).sort((x, y) => batteryOf(x) - batteryOf(y));
  return down[0] ?? rec;
};
export const tiersDayNight = (
  t: Tiers | null,
  night: DayNight,
  need?: number,
  nightPctOverride?: number,
): Tiers | null => {
  if (!t) return t;
  if (nightPctOverride == null && night === 50) return t;
  const r = shiftDayNight(t.rec, night, need, nightPctOverride);
  return r === t.rec ? t : tiersFrom([r]);
};
// Daily kWh need from the entered amount (same conversions as the bot).
export const dailyNeed = (
  path: "res" | "com",
  m: ComMethod,
  v: number,
  price = DEFAULT_KWH_PRICE,
  unit: KwhUnit = "month",
  hours = 0,
) =>
  path === "res" || m === "bill"
    ? v / price / F.days
    : m === "kwh"
      ? dailyFromInput(unit, v, hours, F.days)
      : v / 0.27 / F.days;
export const tieredOptions = (
  path: "res" | "com",
  m: ComMethod,
  v: number,
  price = DEFAULT_KWH_PRICE,
) => tiersFrom(path === "res" ? optionsForResBill(v, price) : optionsForCom(m, v, price));
// Bot-style inverter choice for business systems: sizes that cover the need, then single/three phase.
export const isThreePhase = (p: Preset) => /3 فاز/.test(p.group);
export type InvChoice = { kw: number; single?: Preset; three?: Preset };
// Item keys of a ready-made system (used only as the accessory template for equation sizing).
export const templateOf = (p: Preset): [string, number][] =>
  p.lines ? p.lines.map((l) => [catalogKeyFor(l) ?? l.key, l.qty] as [string, number]) : p.items;
// 8–125 kW systems are sized fully by the equations (see sizing.ts); smaller home systems stay ready-made.
// Home (residential) systems use only 8 / 12 kW single-phase inverters.
export const RES_INV_KEY = /^INV_[A-Z]+_(8|12)K_1P$/;
export const eqEligible = (p: Preset) => templateOf(p).some(([k]) => /^INV_DEYE_|_HV$/.test(k));
export const inverterChoices = (opts: Preset[]): InvChoice[] => {
  if (!opts.length || !opts.every((p) => p.type === "com")) return [];
  const m = new Map<number, InvChoice>();
  for (const p of opts) {
    const kw = kwOf(p);
    const c = m.get(kw) ?? { kw };
    if (isThreePhase(p)) c.three ??= p;
    else c.single ??= p;
    m.set(kw, c);
  }
  return [...m.values()].sort((a, b) => a.kw - b.kw);
};

// Quote lines follow the equations order: panels, inverters, storage, DC, AC, cable, MC4, then the rest.
const LINE_ORDER = [
  "panels",
  "inverters",
  "batteries",
  "racks",
  "battery_controls",
  "dc_boxes",
  "ac_panel",
  "combiner_panels",
  "grid_panels",
  "cables",
  "stands",
  "panel_mounts",
  "install_accessories",
];
const lineRank = (l: { key: string; name: string }, cat?: string) => {
  if (cat === "cables" && /MC4|كنش/i.test(`${l.key} ${l.name}`)) return 8.5;
  const i = cat ? LINE_ORDER.indexOf(cat) : -1;
  return i < 0 ? 99 : i;
};
export const orderLines = <T extends { key: string; name: string }>(
  ls: T[],
  catOf: (l: T) => string | undefined,
): T[] =>
  ls
    .map((l, i) => ({ l, i, r: lineRank(l, catOf(l)) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.l);
