import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { run } from "./runner";
import type { Protocol, ScopeValue } from "./types";
import grapeProtocol from "../../protocols/grape-juice-oral/v1.0.1.protocol.json";
import pomProtocol from "../../protocols/pomegranate-juice-oral/v1.0.1.protocol.json";

// Cast to Protocol (Zod validation will come with the schema module)
const grape = grapeProtocol as unknown as Protocol;
const pom = pomProtocol as unknown as Protocol;
const testHash = "sha256:test";

function toNumber(v: ScopeValue): number {
  if (v instanceof Decimal) return v.toNumber();
  throw new Error(`Expected Decimal, got ${typeof v}: ${v}`);
}

// ─── Grape Juice: Happy Path ──────────────────────────────────

describe("grape juice protocol", () => {
  it("baseline 70kg, had breakfast, medium sweetness", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 70, unit: "kg" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(toNumber(result.outputs.totalMl)).toBeCloseTo(280, 1);
    expect(result.outputs.temperature).toBe("chilled");
    expect(result.warnings).toEqual([]);
    expect(result.hardStops).toEqual([]);
  });

  it("no breakfast → room temp", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 70, unit: "kg" },
        hadBreakfast: { value: false },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(result.outputs.temperature).toBe("room_temp");
  });

  it("unit conversion: 154 lb → ~69.85 kg → ~279.4 mL", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 154, unit: "lb" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    // 154 * 0.45359237 * 4 = 279.413..., rounded to 1 decimal = 279.4
    expect(toNumber(result.outputs.totalMl)).toBeCloseTo(279.4, 1);
  });

  it("hard stop: 100kg → 400 mL exceeds 350", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 100, unit: "kg" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(result.outputs).toEqual({});
    expect(toNumber(result.withheldOutputs!.totalMl)).toBe(400);
    expect(result.hardStops).toContain("maxVolume");
  });

  it("gate failure: dragon possession", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: false, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 70, unit: "kg" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toContain("Gate failures");
    expect(result.gateResults.find((g) => g.gateId === "noDragonPossession")?.passed).toBe(false);
  });

  it("gate failure: wrong attestation", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPEFRUIT" },
      fields: {
        weight: { value: 70, unit: "kg" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toContain("Gate failures");
  });

  it("boundary: 87.5 kg → exactly 350 mL (passes)", () => {
    const result = run({
      protocol: grape,
      protocolHash: testHash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: {
        weight: { value: 87.5, unit: "kg" },
        hadBreakfast: { value: true },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(toNumber(result.outputs.totalMl)).toBe(350);
    expect(result.hardStops).toEqual([]);
  });
});

// ─── Pomegranate Juice ────────────────────────────────────────

describe("pomegranate juice protocol", () => {
  it("baseline: 70kg, age 30, 2 servings, high sweetness", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 70, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "high" },
      },
    });

    expect(result.error).toBeUndefined();
    // totalBaseMl = 70 * 3.5 = 245
    // syrupMl = 70 * 0.5 = 35
    // totalMl = 245 + 35 = 280
    // perServingMl = 280 / 2 = 140
    // not senior → adjustedServingMl = 140, rounded to 0.5 → 140.0
    expect(toNumber(result.outputs.syrupMl)).toBe(35);
    expect(toNumber(result.outputs.totalMl)).toBe(280);
    expect(toNumber(result.outputs.adjustedServingMl)).toBe(140);
    expect(result.warnings).toEqual([]);
    expect(result.hardStops).toEqual([]);
  });

  it("no syrup: medium sweetness", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 70, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(toNumber(result.outputs.syrupMl)).toBe(0);
    expect(toNumber(result.outputs.totalMl)).toBe(245);
  });

  it("senior adjustment: age 70 → 20% reduction", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 70,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 60, unit: "kg" },
        age: { value: 70 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    // totalBaseMl = 60 * 3.5 = 210
    // syrupMl = 0
    // totalMl = 210
    // perServingMl = 210 / 2 = 105
    // senior → 105 * 0.8 = 84, rounded to 0.5 → 84.0
    expect(toNumber(result.outputs.adjustedServingMl)).toBe(84);
  });

  it("increment rounding: 73.3kg, 3 servings → 85.5", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 73.3, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 3 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    // totalBaseMl = 73.3 * 3.5 = 256.55
    // syrupMl = 0
    // totalMl = 256.55
    // perServingMl = 256.55 / 3 = 85.5166...
    // not senior → 85.5166... rounded to 0.5 → 85.5
    expect(toNumber(result.outputs.adjustedServingMl)).toBe(85.5);
  });

  it("per-serving warning: 180 mL exceeds 150 threshold", () => {
    // Need weight and servings such that perServing ~180
    // weight=51.43kg, 1 serving: 51.43*3.5=180.005 → ~180/serving
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 51.43, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 1 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(result.warnings).toContain("perServingWarning");
    expect(result.hardStops).toEqual([]);
  });

  it("hard stop: 100kg, 1 serving → 350 mL/serving > 200", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 25,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 100, unit: "kg" },
        age: { value: 25 },
        servingCount: { value: 1 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(result.hardStops).toContain("maxPerServing");
    expect(result.warnings).toContain("perServingWarning");
  });

  it("gate failure: age under 3", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 2,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 15, unit: "kg" },
        age: { value: 2 },
        servingCount: { value: 1 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toContain("Gate failures");
    expect(result.gateResults.find((g) => g.gateId === "ageCheck")?.passed).toBe(false);
  });

  it("gate failure: wrong attestation (GRAPE instead of POMEGRANATE)", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "GRAPE",
      },
      fields: {
        weight: { value: 70, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toContain("Gate failures");
  });

  it("unit conversion: 176 lb → ~79.83 kg", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 45,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 176, unit: "lb" },
        age: { value: 45 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "medium" },
      },
    });

    expect(result.error).toBeUndefined();
    // 176 * 0.45359237 = 79.8322... * 3.5 = 279.4129...
    // No syrup. totalMl = 279.4129...
    // perServing = 279.4129... / 2 = 139.706...
    // Not senior → 139.706... rounded to 0.5 → 139.5
    expect(toNumber(result.outputs.adjustedServingMl)).toBe(139.5);
  });

  it("transcript entries are generated for each step", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 70, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(result.transcript).toHaveLength(5);
    expect(result.transcript.map((t) => t.stepId)).toEqual([
      "totalBaseMl",
      "syrupMl",
      "totalMl",
      "perServingMl",
      "adjustedServingMl",
    ]);
  });

  it("constraint results are generated for each constraint", () => {
    const result = run({
      protocol: pom,
      protocolHash: testHash,
      gates: {
        noDragonPossession: true,
        ageCheck: 30,
        matchesOrder: "POMEGRANATE",
      },
      fields: {
        weight: { value: 70, unit: "kg" },
        age: { value: 30 },
        servingCount: { value: 2 },
        sweetnessPreference: { value: "low" },
      },
    });

    expect(result.constraintResults).toHaveLength(2);
    expect(result.constraintResults.every((c) => c.passed)).toBe(true);
  });
});

// ─── Lookup Step ─────────────────────────────────────────────

describe("lookup step", () => {
  // Minimal protocol with an enum field and a lookup step
  const lookupProtocol: Protocol = {
    protocolId: "lookup-test",
    version: "1.0.0",
    metadata: {
      displayName: "Lookup Test",
      route: "test",
      substanceLabel: "Test",
      description: "Test protocol for lookup step",
      jurisdictionTags: ["test"],
    },
    fields: [
      {
        id: "tier",
        label: "Tier",
        type: "enum",
        options: [
          { value: "low", label: "Low" },
          { value: "mid", label: "Mid" },
          { value: "high", label: "High" },
        ],
        required: true,
      },
      {
        id: "weight",
        label: "Weight",
        type: "number",
        unit: "kg",
        required: true,
      },
    ],
    constants: {},
    gates: [],
    steps: [
      {
        id: "multiplier",
        label: "Tier Multiplier",
        type: "lookup",
        ref: "tier",
        table: { low: 0.5, mid: 1.0, high: 2.0 },
        output: false,
        explain: "Look up tier multiplier",
      },
      {
        id: "dose",
        label: "Dose",
        type: "expression",
        expression: "multiplier * weight",
        unit: "mg",
        output: true,
        explain: "Multiply tier multiplier by weight",
      },
    ],
    constraints: [],
  };

  it("maps enum value to numeric multiplier", () => {
    const result = run({
      protocol: lookupProtocol,
      protocolHash: testHash,
      gates: {},
      fields: {
        tier: { value: "mid" },
        weight: { value: 70, unit: "kg" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(toNumber(result.intermediates.multiplier)).toBe(1.0);
    expect(toNumber(result.outputs.dose)).toBe(70);
  });

  it("lookup result is usable in subsequent expressions", () => {
    const result = run({
      protocol: lookupProtocol,
      protocolHash: testHash,
      gates: {},
      fields: {
        tier: { value: "high" },
        weight: { value: 50, unit: "kg" },
      },
    });

    expect(result.error).toBeUndefined();
    expect(toNumber(result.intermediates.multiplier)).toBe(2.0);
    expect(toNumber(result.outputs.dose)).toBe(100);
  });

  it("rejects an enum value outside the field's options before lookup", () => {
    const result = run({
      protocol: lookupProtocol,
      protocolHash: testHash,
      gates: {},
      fields: {
        tier: { value: "ultra" },
        weight: { value: 70, unit: "kg" },
      },
    });

    expect(result.error).toContain("'ultra' is not one of the protocol's options");
  });

  it("generates transcript entry for lookup", () => {
    const result = run({
      protocol: lookupProtocol,
      protocolHash: testHash,
      gates: {},
      fields: {
        tier: { value: "low" },
        weight: { value: 60, unit: "kg" },
      },
    });

    expect(result.error).toBeUndefined();
    const lookupEntry = result.transcript.find((t) => t.stepId === "multiplier");
    expect(lookupEntry).toBeDefined();
    expect(lookupEntry!.expression).toBe("lookup(tier)");
    expect(lookupEntry!.substituted).toContain('"low"');
    expect(lookupEntry!.result).toBe("0.5");
  });
});
