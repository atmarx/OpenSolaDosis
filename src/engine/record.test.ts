import { describe, it, expect } from "vitest";
import { run } from "./runner";
import { buildRecord } from "./record";
import { computeHashWeb } from "./hash";
import { protocols } from "../protocols";

const grape = protocols.find((p) => p.protocolId === "grape-juice-oral")!;
const moon = protocols.find((p) => p.protocolId === "moonberry-cordial-oral")!;

describe("calculation record (#2, #6, #9)", () => {
  const result = run({
    protocol: grape,
    protocolHash: grape._hash,
    gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
    fields: { weight: { value: "154", unit: "lb" }, hadBreakfast: { value: true }, sweetnessPreference: { value: "medium" } },
  });
  const text = buildRecord(grape, result);

  it("carries the conversion line", () => expect(text).toContain("Recipient weight: 154 lb × 0.45359237 = 69.85322498 kg"));
  it("carries every step with substituted values", () => {
    for (const t of result.transcript) expect(text).toContain(`= ${t.substituted}`);
  });
  it("carries gate outcomes and constraint checks", () => {
    expect(text).toMatch(/Gates:\n {2}\[PASS\]/);
    expect(text).toMatch(/Checks:\n {2}\[PASS\]/);
  });
  it("prints the full 256-bit hash, not a prefix", () => expect(text).toContain(`Protocol hash: ${grape._hash}`));
  it("carries the protocol's basis (Criterion 4)", () => {
    expect(text).toContain("Basis:\n  This is a demonstration protocol.");
    expect(text).toContain("  - The Grape Juice Dosing Handbook, 3rd Edition (fictional)");
  });
  it("labels demonstration protocols", () => expect(text).toContain("DEMONSTRATION PROTOCOL — NOT FOR CLINICAL USE"));

  it("withholds outputs on a hard stop but keeps the work", () => {
    const stopped = run({
      protocol: grape,
      protocolHash: grape._hash,
      gates: { noDragonPossession: true, matchesOrder: "GRAPE" },
      fields: { weight: { value: "100", unit: "kg" }, hadBreakfast: { value: true }, sweetnessPreference: { value: "medium" } },
    });
    const t = buildRecord(grape, stopped);
    expect(t.startsWith("*** HARD STOP — DO NOT ADMINISTER ***")).toBe(true);
    expect(t).toContain("Total volume: WITHHELD (hard stop)");
    expect(t).toMatch(/\[STOP\]/);
    expect(t).toContain("= 4 * 100");
  });

  it("shows the right-nested divisor with its parentheses (#1)", () => {
    const r = run({
      protocol: moon,
      protocolHash: moon._hash,
      gates: Object.fromEntries(moon.gates.map((g) => [g.id, g.type === "boolean" ? g.expected : g.type === "attestation" ? g.expectedText : 0])),
      fields: Object.fromEntries(
        moon.fields.map((f) => [f.id, f.type === "enum" ? { value: f.options[7].value } : { value: f.id.includes("eight") ? "70" : f.id.startsWith("dusk") ? "4.0" : "1.5", unit: f.type === "number" ? f.unit : undefined }])
      ),
    });
    expect(r.error).toBeUndefined();
    const divisor = r.transcript.find((t) => t.expression.includes("/ ("));
    expect(divisor?.substituted).toMatch(/ \/ \(.+ \* \(1 - .+\)\)$/);
  });
});

describe("runtime hash self-check parity", () => {
  it("Web Crypto hash of each bundled protocol equals the build hash", async () => {
    for (const p of protocols) {
      const { _hash, ...body } = p;
      expect(await computeHashWeb(body), p.protocolId).toBe(_hash);
    }
  });

  it("any edit changes the hash", async () => {
    const { _hash, ...body } = grape;
    const tampered = JSON.parse(JSON.stringify(body));
    tampered.constraints[0].max = 3500;
    expect(await computeHashWeb(tampered)).not.toBe(_hash);
  });
});
