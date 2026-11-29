/**
 * Regression tests from the Nov 2026 red-team pass (Vex, round 1).
 * Each block names the finding it pins down.  If one of these goes red,
 * a claim in reports/regulatory-guidance-clinical-calculators.md just
 * became false.
 */
import { describe, it, expect } from "vitest";
import Decimal from "./decimal";
import { run, type FieldInput } from "./runner";
import { parse, MAX_NESTING } from "./parser";
import { evaluate } from "./evaluator";
import { applyRounding } from "./rounding";
import type { Protocol, Step, Gate, Field, Constraint, Scope } from "./types";

const H = "sha256:test";

function proto(parts: {
  fields?: Field[];
  constants?: Protocol["constants"];
  gates?: Gate[];
  steps: Step[];
  constraints?: Constraint[];
}): Protocol {
  return {
    protocolId: "redteam",
    version: "1.0.0",
    metadata: {
      displayName: "Red Team",
      route: "test",
      substanceLabel: "test",
      description: "regression fixture",
      jurisdictionTags: ["TEST"],
      demonstration: true,
    },
    fields: parts.fields ?? [],
    constants: parts.constants ?? {},
    gates: parts.gates ?? [],
    steps: parts.steps,
    constraints: parts.constraints ?? [],
  };
}

const weightField: Field = {
  id: "weight",
  label: "Weight",
  type: "number",
  unit: "kg",
  allowedUnits: ["kg", "lb"],
  required: true,
  min: 1,
  max: 300,
};

const doseStep: Step = {
  id: "dose",
  label: "Dose",
  type: "expression",
  expression: "weight * 4",
  unit: "mL",
  output: true,
  round: { mode: "halfUp", decimals: 1 },
  explain: "4 mL/kg",
};

function scopeOf(vars: Record<string, string | boolean>): Scope {
  const s: Scope = new Map();
  for (const [k, v] of Object.entries(vars)) s.set(k, typeof v === "string" ? new Decimal(v) : v);
  return s;
}

// ─── #1 Transcript keeps grouping ─────────────────────────────

describe("#1 substituted transcript preserves grouping", () => {
  const scope = scopeOf({ a: "1", b: "2", c: "3", n: "-3", t: true, f: false });

  const cases: [string, string][] = [
    ["(a + b) * c", "(1 + 2) * 3"],
    ["a / (b * c)", "1 / (2 * 3)"],
    ["-(a - b)", "-(1 - 2)"],
    ["a - (b - c)", "1 - (2 - 3)"],
    ["a - (b + c)", "1 - (2 + 3)"],
    ["a - b - c", "1 - 2 - 3"],
    ["a * b + c", "1 * 2 + 3"],
    ["a + b * c", "1 + 2 * 3"],
    ["(a * b) / c", "1 * 2 / 3"],
    ["a / b / c", "1 / 2 / 3"],
    ["a / (b / c)", "1 / (2 / 3)"],
    ["a - n", "1 - (-3)"],
    ["n * a", "-3 * 1"],
    ["-n", "-(-3)"],
    ["(a + b) > c && t", "1 + 2 > 3 && true"],
    ["!(t && f)", "!(true && false)"],
    ["t && (f || t)", "true && (false || true)"],
  ];

  for (const [expr, shown] of cases) {
    it(`${expr} → ${shown}`, () => {
      expect(evaluate(parse(expr), scope).substituted).toBe(shown);
    });
  }

  it("every substituted line re-parses to the same value", () => {
    for (const [expr] of cases) {
      const original = evaluate(parse(expr), scope);
      const redo = evaluate(parse(original.substituted), new Map());
      if (original.value instanceof Decimal) {
        expect((redo.value as Decimal).eq(original.value), expr).toBe(true);
      } else {
        expect(redo.value, expr).toBe(original.value);
      }
    }
  });

  it("never prints exponent notation", () => {
    const r = evaluate(parse("a / 10000000"), scope);
    expect(r.value.toString()).toBe("1e-7");
    const p = proto({ fields: [weightField], steps: [{ ...doseStep, expression: "weight / 10000000", round: undefined }] });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: 1, unit: "kg" } } });
    expect(res.transcript[0].result).toBe("0.0000001");
  });
});

// ─── #2 Conversions are part of the record ────────────────────

describe("#2 unit conversions are recorded", () => {
  it("200 lb shows the lb→kg line", () => {
    const res = run({ protocol: proto({ fields: [weightField], steps: [doseStep] }), protocolHash: H, gates: {}, fields: { weight: { value: 200, unit: "lb" } } });
    expect(res.error).toBeUndefined();
    expect(res.conversions).toEqual([
      { fieldId: "weight", label: "Weight", enteredValue: "200", enteredUnit: "lb", convertedValue: "90.718474", canonicalUnit: "kg", factor: "0.45359237" },
    ]);
    expect(res.transcript[0].substituted).toBe("90.718474 * 4");
  });

  it("rejects a unit the field doesn't allow", () => {
    const res = run({ protocol: proto({ fields: [weightField], steps: [doseStep] }), protocolHash: H, gates: {}, fields: { weight: { value: 70, unit: "g" } } });
    expect(res.error).toMatch(/unit 'g' is not allowed/);
  });
});

// ─── #4 numberCompare gates respect units ─────────────────────

describe("#4 numberCompare gate converts before comparing", () => {
  const gate: Gate = { id: "minWeight", label: "≥ 40 kg", type: "numberCompare", fieldRef: "weight", operator: ">=", value: 40, unit: "kg", blocker: true, failMessage: "too light" };
  const p = proto({ fields: [weightField], gates: [gate], steps: [doseStep] });

  it("50 lb (22.7 kg) fails a ≥ 40 kg gate", () => {
    const res = run({ protocol: p, protocolHash: H, gates: { minWeight: 50 }, fields: { weight: { value: 50, unit: "lb" } } });
    expect(res.error).toMatch(/Gate failures: minWeight/);
    expect(res.gateResults[0].passed).toBe(false);
    expect(res.outputs).toEqual({});
  });

  it("100 lb (45.4 kg) passes", () => {
    const res = run({ protocol: p, protocolHash: H, gates: { minWeight: 100 }, fields: { weight: { value: 100, unit: "lb" } } });
    expect(res.error).toBeUndefined();
    expect(res.gateResults[0].details).toMatch(/45\.359237 kg\) >= 40 kg — pass/);
  });

  it("ignores whatever number the UI claims for the gate", () => {
    const res = run({ protocol: p, protocolHash: H, gates: { minWeight: 999 }, fields: { weight: { value: 30, unit: "kg" } } });
    expect(res.gateResults[0].passed).toBe(false);
  });
});

// ─── #5 Field declarations are enforced ───────────────────────

describe("#5 field min/max/integer are enforced", () => {
  const p = proto({ fields: [weightField], steps: [doseStep] });
  const go = (w: FieldInput) => run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: w } });

  it("-100 kg is refused", () => expect(go({ value: -100, unit: "kg" }).error).toMatch(/below the protocol minimum of 1 kg/));
  it("max is checked after conversion: 700 lb (317.5 kg) > 300 kg", () => expect(go({ value: 700, unit: "lb" }).error).toMatch(/above the protocol maximum of 300 kg/));
  it("650 lb (294.8 kg) is fine", () => expect(go({ value: 650, unit: "lb" }).error).toBeUndefined());
  it("non-numeric text is refused", () => expect(go({ value: "seventy", unit: "kg" }).error).toMatch(/not a valid number/));
  it("exponent and hex forms are refused", () => {
    expect(go({ value: "1e2", unit: "kg" }).error).toMatch(/not a valid number/);
    expect(go({ value: "0x40", unit: "kg" }).error).toMatch(/not a valid number/);
  });
  it("string input never passes through a float", () => {
    const res = go({ value: "70.123456789012345678901", unit: "kg" });
    expect(res.transcript[0].substituted).toBe("70.123456789012345678901 * 4");
  });

  it("integer fields refuse fractions", () => {
    const ip = proto({
      fields: [{ id: "servings", label: "Servings", type: "integer", required: true, min: 1, max: 10 }],
      steps: [{ id: "x", label: "x", type: "expression", expression: "servings * 2", output: true, explain: "" }],
    });
    expect(run({ protocol: ip, protocolHash: H, gates: {}, fields: { servings: { value: 1.5 } } }).error).toMatch(/whole number/);
    expect(run({ protocol: ip, protocolHash: H, gates: {}, fields: { servings: { value: -2 } } }).error).toMatch(/below the protocol minimum/);
    expect(run({ protocol: ip, protocolHash: H, gates: {}, fields: { servings: { value: 3 } } }).error).toBeUndefined();
  });
});

// ─── #8 Rounding spec can't produce NaN or flip direction ─────

describe("#8 rounding increments", () => {
  it("increment 0 throws instead of NaN", () => {
    expect(() => applyRounding(new Decimal("280.3"), { mode: "halfUp", increment: 0 })).toThrow(/positive/);
  });
  it("negative increment throws instead of flipping floor", () => {
    expect(() => applyRounding(new Decimal("280.3"), { mode: "floor", increment: -0.5 })).toThrow(/positive/);
  });
});

// ─── #9 Hard stops check the value the user is handed ─────────

describe("#9 constraints use the rounded output", () => {
  it("349.95 limit stops an output that rounds to 350", () => {
    const p = proto({
      fields: [weightField],
      constants: { maxMl: { value: 349.95 } },
      steps: [{ ...doseStep, expression: "weight * 4", round: { mode: "halfUp", decimals: 0 } }],
      constraints: [{ id: "maxVolume", type: "range", ref: "dose", max: "maxMl", severity: "hardStop", message: "Over max" }],
    });
    // 87.4875 kg × 4 = 349.95 exactly → rounds to 350
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: "87.4875", unit: "kg" } } });
    expect(res.outputs).toEqual({});
    expect(res.withheldOutputs!.dose.toString()).toBe("350");
    expect(res.hardStops).toEqual(["maxVolume"]);
  });
});

// ─── #10 Division residue can't eat a decimal place ───────────

describe("#10 precision residue", () => {
  it("x / 7 * 7 with truncate(1) stays 10", () => {
    const p = proto({
      fields: [weightField],
      steps: [{ id: "x", label: "x", type: "expression", expression: "weight / 7 * 7", output: true, round: { mode: "truncate", decimals: 1 }, explain: "" }],
    });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: 10, unit: "kg" } } });
    expect(res.outputs.x.toString()).toBe("10");
  });

  it("floor to 0.5 increment stays 10", () => {
    expect(applyRounding(new Decimal(10).div(7).times(7), { mode: "floor", increment: 0.5 }).toString()).toBe("10");
  });
});

// ─── #13 Small items ──────────────────────────────────────────

describe("#13 non-blocker gates and lookups", () => {
  it("a failed non-blocker gate warns instead of failing the run", () => {
    const p = proto({
      fields: [weightField],
      gates: [{ id: "soft", label: "Soft check", type: "boolean", expected: true, blocker: false, failMessage: "Heads up" }],
      steps: [doseStep],
    });
    const res = run({ protocol: p, protocolHash: H, gates: { soft: false }, fields: { weight: { value: 70, unit: "kg" } } });
    expect(res.error).toBeUndefined();
    expect(res.warnings).toContain("gate:soft");
    expect(res.outputs.dose.toString()).toBe("280");
  });

  it("lookup tables don't inherit Object.prototype keys", () => {
    const p = proto({
      fields: [{ id: "tier", label: "Tier", type: "string", required: true }],
      steps: [{ id: "m", label: "m", type: "lookup", ref: "tier", table: { low: 1 }, output: true, explain: "" }],
    });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { tier: { value: "constructor" } } });
    expect(res.error).toMatch(/key 'constructor' not found/);
  });
});

// ─── Input parsing (Huckvale 2015; Omnipod 5 recalls Z-0591-2024, Z-2016-2025) ──

describe("numeric entry parsing", () => {
  const p = proto({ fields: [{ ...weightField, min: 0 }], steps: [{ ...doseStep, round: undefined }] });
  const go = (v: string) => run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: v, unit: "kg" } } });
  it("a leading decimal point is kept: '.5' is 0.5, not 5", () => expect(go(".5").transcript[0].substituted).toBe("0.5 * 4"));
  it("a comma decimal is refused, not read as 1", () => expect(go("0,1").error).toMatch(/not a valid number/));
  it("blank is treated as missing", () => expect(go("  ").error).toMatch(/Missing required field/));
});

// ─── Round 2 ──────────────────────────────────────────────────

describe("round 2: rounding sign and text fields", () => {
  it("never returns negative zero", () => {
    expect(Object.is(applyRounding(new Decimal("-0.04"), { mode: "halfUp", decimals: 1 }).toNumber(), -0)).toBe(false);
  });
  it("string fields refuse bidi overrides", () => {
    const p = proto({ fields: [{ id: "note", label: "Note", type: "string", required: true }, weightField], steps: [doseStep] });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { note: { value: "pen\u202Eicillin" }, weight: { value: 70, unit: "kg" } } });
    expect(res.error).toMatch(/invisible formatting/);
  });
  it("records the engine version", () => {
    const res = run({ protocol: proto({ fields: [weightField], steps: [doseStep] }), protocolHash: H, gates: {}, fields: { weight: { value: 70, unit: "kg" } } });
    expect(res.engineVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe("parser nesting limit", () => {
  it("accepts ordinary nesting and refuses pathological nesting", () => {
    expect(() => parse("(".repeat(20) + "1" + ")".repeat(20))).not.toThrow();
    expect(() => parse("(".repeat(5000) + "1" + ")".repeat(5000))).toThrow(new RegExp(`deeper than ${MAX_NESTING}`));
    expect(() => parse("-".repeat(5000) + "1")).toThrow(/deeper than/);
  });
});

// ─── Round 3 ──────────────────────────────────────────────────

describe("round 3", () => {
  const scope3 = new Map<string, Decimal | boolean | string>([["a", new Decimal(1)], ["b", new Decimal(2)], ["c", true]]);

  it("#3 comparisons on the left of a comparison keep their parentheses", () => {
    for (const expr of ["(a < b) == c", "(a == a) != (b == b)", "!(a < b) == c"]) {
      const r = evaluate(parse(expr), scope3);
      expect(() => parse(r.substituted), `${expr} → ${r.substituted}`).not.toThrow();
      expect(evaluate(parse(r.substituted), new Map()).value, expr).toBe(r.value);
    }
  });

  it("#2 a text value with a quote is refused, not printed ambiguously", () => {
    const s = new Map<string, Decimal | boolean | string>([["allergy", 'x" == "x" || "y']]);
    expect(() => evaluate(parse('allergy == "none"'), s)).toThrow(/can't be shown faithfully/);
  });

  it("#2 backslashes in string literals are refused", () => {
    expect(() => parse('a == "x\\"y"')).toThrow(/Backslash/);
  });

  it("#1 a hard stop leaves outputs empty and keeps the refused values separately", () => {
    const p = proto({
      fields: [weightField],
      constants: { maxMl: { value: 350 } },
      steps: [doseStep],
      constraints: [{ id: "maxVolume", type: "range", ref: "dose", max: "maxMl", severity: "hardStop", message: "Over" }],
    });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: 95, unit: "kg" } } });
    expect(res.outputs).toEqual({});
    expect(res.withheldOutputs?.dose.toString()).toBe("380");
  });

  it("#5 a limit must hold for the unrounded value later steps use", () => {
    const p = proto({
      fields: [weightField],
      constants: { maxMg: { value: 50 } },
      steps: [
        { id: "dose", label: "Dose", type: "expression", expression: "weight * 1", unit: "mg", output: true, round: { mode: "halfUp", increment: 5 }, explain: "" },
        { id: "vol", label: "Vol", type: "expression", expression: "dose / 10", unit: "mL", output: true, explain: "" },
      ],
      constraints: [{ id: "ceiling", type: "range", ref: "dose", max: "maxMg", severity: "hardStop", message: "Over" }],
    });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: "52.4", unit: "kg" } } });
    expect(res.withheldOutputs?.dose.toString()).toBe("50");
    expect(res.hardStops).toEqual(["ceiling"]);
    expect(res.constraintResults[0].details).toMatch(/unrounded/);
  });

  it("#8 the record holds normalized numbers, not ISMP do-not-use notation", () => {
    const p = proto({ fields: [{ ...weightField, min: 0 }], steps: [doseStep] });
    for (const [typed, shown] of [["70.", "70"], ["+70", "70"], ["0070", "70"], [".5", "0.5"]]) {
      const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: typed, unit: "kg" } } });
      expect(res.fieldInputs.weight.value, typed).toBe(shown);
    }
  });

  it("#10 a bad field behind a gate reports the field as well as the gate", () => {
    const gate: Gate = { id: "minWeight", label: "≥ 40 kg", type: "numberCompare", fieldRef: "weight", operator: ">=", value: 40, unit: "kg", blocker: true, failMessage: "" };
    const p = proto({ fields: [weightField], gates: [gate], steps: [doseStep] });
    const res = run({ protocol: p, protocolHash: H, gates: {}, fields: { weight: { value: "-5", unit: "kg" } } });
    expect(res.error).toMatch(/^Gate failures: minWeight \(Weight: -5 kg is below the protocol minimum/);
  });
});
