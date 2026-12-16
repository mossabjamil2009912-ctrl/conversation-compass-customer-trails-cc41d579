import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULAS as F, exceedsLvNightLimit, mergeFormulas } from "@/lib/formulas";
import { dailyFromPeriodLoads, nightPctFromLoads } from "@/lib/load-hours";
import workflow from "../../n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json";

describe("total night energy voltage limit", () => {
  it("keeps LV available at 45 kWh and below, but selects HV above 45", () => {
    expect(exceedsLvNightLimit(80, 50, F)).toBe(false);
    expect(exceedsLvNightLimit(90, 50, F)).toBe(false);
    expect(exceedsLvNightLimit(90.02, 50, F)).toBe(true);
  });
  it("uses the editable limit and restores 45 for older settings", () => {
    const custom = mergeFormulas({ lvMaxNightKwh: 60 });
    expect(custom.lvMaxNightKwh).toBe(60);
    expect(exceedsLvNightLimit(100, 50, custom)).toBe(false);
    expect(exceedsLvNightLimit(122, 50, custom)).toBe(true);
    expect(mergeFormulas({}).lvMaxNightKwh).toBe(45);
  });
  it("sums the whole night: a 5 kW load for ten hours is 50 kWh", () => {
    const periods = [{ from: 20, to: 6, kw: 5 }];
    expect(dailyFromPeriodLoads(periods)).toBe(50);
    expect(exceedsLvNightLimit(dailyFromPeriodLoads(periods), nightPctFromLoads(periods), F)).toBe(
      true,
    );
  });
  it("does not use the day load or battery usable-capacity factor", () => {
    const periods = [
      { from: 8, to: 18, kw: 100 },
      { from: 18, to: 23, kw: 9 },
    ];
    expect(exceedsLvNightLimit(dailyFromPeriodLoads(periods), nightPctFromLoads(periods), F)).toBe(
      false,
    );
  });
  it("bot matches the boundary and the administrator's changed limit", () => {
    const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode;
    if (!code) throw new Error("Missing bot sizing flow");
    const start = code.indexOf("function szForceHv()");
    const end = code.indexOf("function szVolt()", start);
    if (start < 0 || end < start) throw new Error("Missing bot night limit port");
    const run = new Function(
      "ACTES_F",
      "szNeed",
      "dnShare",
      "ACTES_FN",
      `${code.slice(start, end)}; return szForceHv();`,
    );
    for (const [daily, pct, limit] of [
      [90, 50, 45],
      [90.02, 50, 45],
      [100, 50, 60],
      [122, 50, 60],
    ]) {
      const f = mergeFormulas({ lvMaxNightKwh: limit });
      expect(
        run(
          f,
          () => daily,
          () => pct,
          (v: number) => v,
        ),
      ).toBe(exceedsLvNightLimit(daily!, pct!, f));
    }
  });
  it("bot asks night usage first, skips voltage above the limit and offers both at the boundary", () => {
    const code = workflow.nodes.find((n) => n.name === "State Machine")?.parameters.jsCode;
    if (!code) throw new Error("Missing bot sizing flow");
    const start = code.indexOf("function szStart(head)");
    const end = code.indexOf("function szApply(p)", start);
    const run = new Function(
      "ACTES_F",
      "share",
      "force",
      `
      var step = '', response = '', phase_type = '';
      function dnShare() { return share; }
      function dnStart() { step = 'day_night'; }
      function szForceHv() { return force; }
      function szSpecs() { return [1]; }
      function szOptions() { return [1]; }
      function szNeed() { return 100; }
      function szForLoad() { return true; }
      function szModeAsk() { return 'mode'; }
      function szVoltAsk() { return 'voltage'; }
      ${code.slice(start, end)}
      szStart(''); return { step, phase_type };
    `,
    );
    expect(run(F, 0, false)).toEqual({ step: "day_night", phase_type: "" });
    expect(run(F, 50, true)).toEqual({ step: "sz_mode_ask", phase_type: "hv" });
    expect(run(F, 50, false)).toEqual({ step: "sz_volt_ask", phase_type: "" });
  });
});
