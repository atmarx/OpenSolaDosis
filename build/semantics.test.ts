import { describe, it, expect } from "vitest";
import { validateSemantics } from "./semantics";
import { ProtocolSchema } from "../src/engine/schema";
import type { Protocol } from "../src/engine/types";

function base(): Protocol {
  return {
    protocolId: "t", version: "1.0.0",
    metadata: { displayName: "T", route: "oral", substanceLabel: "t", description: "", jurisdictionTags: [], demonstration: true },
    fields: [{ id: "weight", label: "Weight", type: "number", unit: "kg", allowedUnits: ["kg", "lb"], required: true, min: 1, max: 300 }],
    constants: { k: { value: 4 } },
    gates: [],
    steps: [
      { id: "dose", label: "Dose", type: "expression", expression: "weight * k", output: true, explain: "" },
    ],
    constraints: [],
  };
}

const check = (p: Protocol) => () => validateSemantics(p, "t.json");

describe("validateSemantics (#7)", () => {
  it("accepts the base fixture", () => expect(check(base())).not.toThrow());

  it("catches an undefined identifier", () => {
    const p = base();
    p.steps[0] = { ...p.steps[0], expression: "wieght * k" } as Protocol["steps"][0];
    expect(check(p)).toThrow(/references 'wieght'/);
  });

  it("catches a typo in the else branch nobody exercised", () => {
    const p = base();
    p.steps.push({ id: "adj", label: "Adj", type: "conditional", condition: "dose > 100",
      then: { expression: "dose * 0.8" }, else: { expression: "dsoe" }, output: true, explain: "" });
    expect(check(p)).toThrow(/else references 'dsoe'/);
  });

  it("catches a forward reference", () => {
    const p = base();
    p.steps.unshift({ id: "early", label: "Early", type: "expression", expression: "dose + 1", output: false, explain: "" });
    expect(check(p)).toThrow(/references 'dose'/);
  });

  it("catches a gate in a different unit than its field (#4)", () => {
    const p = base();
    p.gates.push({ id: "g", label: "≥ 88 lb", type: "numberCompare", fieldRef: "weight", operator: ">=", value: 88, unit: "lb", blocker: true, failMessage: "" });
    expect(check(p)).toThrow(/Gate 'g' is in 'lb' but field 'weight' is in 'kg'/);
  });

  it("catches allowedUnits missing the canonical unit", () => {
    const p = base();
    (p.fields[0] as { allowedUnits: string[] }).allowedUnits = ["lb"];
    expect(check(p)).toThrow(/must include its canonical unit 'kg'/);
  });
});

describe("ProtocolSchema strictness (#8, Criterion 4)", () => {
  it("rejects a misspelled key instead of stripping it", () => {
    const p = base() as unknown as Record<string, unknown>;
    const steps = p.steps as Record<string, unknown>[];
    steps[0] = { ...steps[0], rounding: { mode: "halfUp", decimals: 1 } };
    const r = ProtocolSchema.safeParse(p);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toMatch(/rounding/);
  });

  it("rejects increment 0, negative increments, and decimals+increment", () => {
    for (const round of [{ mode: "halfUp", increment: 0 }, { mode: "floor", increment: -0.5 }, { mode: "halfUp", decimals: 1, increment: 0.5 }, { mode: "halfUp" }]) {
      const p = base() as unknown as { steps: Record<string, unknown>[] };
      p.steps[0] = { ...p.steps[0], round };
      expect(ProtocolSchema.safeParse(p).success, JSON.stringify(round)).toBe(false);
    }
  });

  it("requires references and evidence basis unless declared a demonstration", () => {
    const p = base();
    p.metadata = { ...p.metadata, demonstration: undefined };
    const r = ProtocolSchema.safeParse(p);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path.join("."))).toEqual(["metadata.references", "metadata.evidenceBasis"]);
    p.metadata = { ...p.metadata, references: ["Local P&T committee protocol 2026-14"], evidenceBasis: "Institutional protocol" };
    expect(ProtocolSchema.safeParse(p).success).toBe(true);
  });
});
