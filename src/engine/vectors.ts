/**
 * Test-vector checking, shared by the vitest harness and build/validate.ts
 * so "the build runs every vector" and "the tests run every vector" are the
 * same statement.
 */
import Decimal from "./decimal";
import { run } from "./runner";
import type { Protocol, TestVector, ScopeValue } from "./types";

function same(actual: ScopeValue | undefined, expected: number | string | boolean): boolean {
  if (actual === undefined) return false;
  if (actual instanceof Decimal) {
    return typeof expected !== "boolean" && actual.eq(new Decimal(String(expected)));
  }
  return actual === expected;
}

function show(v: ScopeValue | undefined): string {
  if (v === undefined) return "(missing)";
  return v instanceof Decimal ? v.toFixed() : JSON.stringify(v);
}

/** Returns a list of mismatches; empty means the vector passes. */
export function checkVector(protocol: Protocol, vector: TestVector): string[] {
  const problems: string[] = [];
  const result = run({ protocol, protocolHash: "sha256:vector", gates: vector.gates, fields: vector.inputs });
  const exp = vector.expect;

  if (exp.gateFailures && exp.gateFailures.length > 0) {
    if (!result.error) problems.push("expected gate failure, run succeeded");
    const failed = result.gateResults.filter((g) => !g.passed && g.blocker).map((g) => g.gateId).sort();
    const want = [...exp.gateFailures].sort();
    if (JSON.stringify(failed) !== JSON.stringify(want)) {
      problems.push(`gate failures: expected [${want}], got [${failed}]`);
    }
    if (Object.keys(result.outputs).length > 0) problems.push("gate failure still produced outputs");
    return problems;
  }

  if (result.error) {
    problems.push(`unexpected error: ${result.error}`);
    return problems;
  }

  const outs = result.withheldOutputs ?? result.outputs;
  for (const [k, v] of Object.entries(exp.outputs ?? {})) {
    if (!same(outs[k], v)) problems.push(`output.${k}: expected ${v}, got ${show(outs[k])}`);
  }
  for (const [k, v] of Object.entries(exp.intermediates ?? {})) {
    if (!same(result.intermediates[k], v)) problems.push(`intermediate.${k}: expected ${v}, got ${show(result.intermediates[k])}`);
  }
  // Omitted means "none": a vector can't pass by forgetting to look.
  const wantWarnings = exp.warnings ?? [];
  const wantStops = exp.hardStops ?? [];
  if (JSON.stringify(result.warnings) !== JSON.stringify(wantWarnings)) {
    problems.push(`warnings: expected ${JSON.stringify(wantWarnings)}, got ${JSON.stringify(result.warnings)}`);
  }
  if (JSON.stringify(result.hardStops) !== JSON.stringify(wantStops)) {
    problems.push(`hardStops: expected ${JSON.stringify(wantStops)}, got ${JSON.stringify(result.hardStops)}`);
  }
  return problems;
}
