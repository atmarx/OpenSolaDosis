/**
 * The calculation record: the plain-text block a clinician copies or prints
 * into the chart.  It carries the whole argument, not just the answer —
 * gate outcomes, every unit conversion, every step with substituted values,
 * every constraint check, and the full SHA-256 of the protocol that ran.
 *
 * Kept in the engine (not the UI) so it is unit-tested and so the copied
 * text, the printed page and the on-screen summary cannot drift apart.
 */
import Decimal, { display } from "./decimal";
import type { Protocol, RunResult, ScopeValue, RoundingSpec } from "./types";

const RULE = "─".repeat(40);

function fmt(v: ScopeValue): string {
  return v instanceof Decimal ? display(v) : String(v);
}

function describeRounding(r: RoundingSpec): string {
  const how = r.increment !== undefined ? `to nearest ${r.increment}` : `to ${r.decimals} dp`;
  return `${r.mode} ${how}`;
}

/** True when the record must not be used to administer anything. */
export function isWithheld(result: RunResult): boolean {
  return result.hardStops.length > 0;
}

function headerFromTemplate(protocol: Protocol, result: RunResult): string[] {
  const withheld = isWithheld(result);
  return protocol.summaryTemplate!.map((line) =>
    line.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      switch (key) {
        case "_protocolName": return protocol.metadata.displayName;
        case "_protocolVersion": return protocol.version;
        case "_protocolHash": return result.protocolHash;
        case "_sessionId": return result.sessionId;
        case "_timestamp": return result.timestamp;
      }
      const step = protocol.steps.find((s) => s.id === key);
      if (step && step.output && withheld) return "WITHHELD (hard stop)";
      const val = result.outputs[key] ?? result.intermediates[key];
      if (val !== undefined) return `${fmt(val)} ${step?.unit ?? ""}`.trimEnd();
      const fi = result.fieldInputs[key];
      if (fi) return `${fi.value} ${fi.unit ?? ""}`.trimEnd();
      return `{{${key}}}`;
    })
  );
}

function defaultHeader(protocol: Protocol, result: RunResult): string[] {
  const withheld = isWithheld(result);
  const lines = [
    `Protocol: ${protocol.metadata.displayName} v${protocol.version}`,
    RULE,
    "Inputs:",
  ];
  for (const field of protocol.fields) {
    const fi = result.fieldInputs[field.id];
    if (fi) lines.push(`  ${field.label}: ${fi.value} ${fi.unit ?? ""}`.trimEnd());
  }
  lines.push("", "Outputs:");
  for (const step of protocol.steps) {
    if (!step.output) continue;
    const val = (result.withheldOutputs ?? result.outputs)[step.id];
    if (val === undefined) continue;
    lines.push(withheld
      ? `  ${step.label}: WITHHELD (hard stop)`
      : `  ${step.label}: ${fmt(val)} ${step.unit ?? ""}`.trimEnd());
  }
  return lines;
}

export function buildRecord(protocol: Protocol, result: RunResult): string {
  const lines: string[] = [];

  if (isWithheld(result)) {
    lines.push("*** HARD STOP — DO NOT ADMINISTER ***");
    for (const c of result.constraintResults) {
      if (!c.passed && c.severity === "hardStop") lines.push(`*** ${c.message}`);
    }
    lines.push("");
  }
  if (protocol.metadata.demonstration) {
    lines.push("[DEMONSTRATION PROTOCOL — NOT FOR CLINICAL USE]", "");
  }

  lines.push(...(protocol.summaryTemplate ? headerFromTemplate(protocol, result) : defaultHeader(protocol, result)));

  // ── The work ──
  lines.push(RULE);

  if (result.gateResults.length > 0) {
    lines.push("Gates:");
    for (const g of result.gateResults) {
      const gate = protocol.gates.find((x) => x.id === g.gateId);
      const mark = g.passed ? "PASS" : g.blocker ? "FAIL" : "WARN";
      lines.push(`  [${mark}] ${gate?.label ?? g.gateId}${g.details ? ` — ${g.details}` : ""}`);
    }
  }

  if (result.conversions.length > 0) {
    lines.push("Unit conversions:");
    for (const c of result.conversions) {
      lines.push(`  ${c.label}: ${c.enteredValue} ${c.enteredUnit} × ${c.factor} = ${c.convertedValue} ${c.canonicalUnit}`);
    }
  }

  if (result.transcript.length > 0) {
    lines.push("Calculation:  (values shown to 30 significant digits; the engine carries 40)");
    result.transcript.forEach((t, i) => {
      const step = protocol.steps.find((s) => s.id === t.stepId);
      const unit = step?.unit ? ` ${step.unit}` : "";
      lines.push(`  ${i + 1}. ${t.label}${t.branchTaken ? ` [${t.branchTaken}]` : ""}`);
      lines.push(`     ${t.expression}`);
      lines.push(`     = ${t.substituted}`);
      lines.push(`     = ${t.result}${unit}`);
      if (t.rounded !== undefined && t.roundingSpec && t.rounded !== t.result) {
        lines.push(`     → ${t.rounded}${unit} (${describeRounding(t.roundingSpec)})`);
      }
    });
  }

  if (result.constraintResults.length > 0) {
    lines.push("Checks:");
    for (const c of result.constraintResults) {
      const mark = c.passed ? "PASS" : c.severity === "hardStop" ? "STOP" : "WARN";
      lines.push(`  [${mark}] ${c.details}`);
    }
  }

  const { evidenceBasis, references = [] } = protocol.metadata;
  if (evidenceBasis || references.length > 0) {
    lines.push("Basis:");
    if (evidenceBasis) lines.push(`  ${evidenceBasis}`);
    for (const r of references) lines.push(`  - ${r}`);
  }

  lines.push(RULE);
  lines.push(`Protocol: ${result.protocolId}@${result.protocolVersion}`);
  lines.push(`Protocol hash: ${result.protocolHash}`);
  lines.push(`Engine: OpenSolaDosis ${result.engineVersion}`);
  lines.push(`Calculated: ${result.timestamp}`);
  lines.push(`Record ID: ${result.sessionId} (not stored anywhere; correlates copies of this record)`);

  return lines.join("\n");
}
