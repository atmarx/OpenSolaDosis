/**
 * Protocol Test Harness
 *
 * Discovers all .test.json files under protocols/, loads the corresponding
 * protocol JSON, and runs each test vector through the engine. This is
 * the integration test layer — it proves that the protocol JSON + engine
 * produce the expected results for every hand-crafted scenario.
 */
import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { run } from "./runner";
import type { Protocol, TestVector, ScopeValue } from "./types";

// ─── Protocol imports ─────────────────────────────────────────

import grapeProtocol from "../../protocols/grape-juice-oral/v1.0.0.protocol.json";
import pomProtocol from "../../protocols/pomegranate-juice-oral/v1.0.0.protocol.json";
import dragonsBreathProtocol from "../../protocols/dragons-breath-oral/v1.0.0.protocol.json";

const protocols: Record<string, Protocol> = {
  "grape-juice-oral@1.0.0": grapeProtocol as unknown as Protocol,
  "pomegranate-juice-oral@1.0.0": pomProtocol as unknown as Protocol,
  "dragons-breath-oral@1.0.0": dragonsBreathProtocol as unknown as Protocol,
};

// ─── Test vector imports ──────────────────────────────────────

// Grape juice vectors
import grapeBaseline from "../../protocols/grape-juice-oral/tests/baseline-70kg.test.json";
import grapeBoundaryAt from "../../protocols/grape-juice-oral/tests/boundary-at-max.test.json";
import grapeBoundaryOver from "../../protocols/grape-juice-oral/tests/boundary-just-over-max.test.json";
import grapeGateDragon from "../../protocols/grape-juice-oral/tests/gate-fail-dragon.test.json";
import grapeGateAttest from "../../protocols/grape-juice-oral/tests/gate-fail-attestation.test.json";
import grapeHardstop from "../../protocols/grape-juice-oral/tests/max-volume-hardstop.test.json";
import grapeNoBreakfast from "../../protocols/grape-juice-oral/tests/no-breakfast-room-temp.test.json";
import grapeRounding from "../../protocols/grape-juice-oral/tests/rounding-half-up.test.json";
import grapeUnitConv from "../../protocols/grape-juice-oral/tests/unit-conversion-lbs.test.json";

// Pomegranate juice vectors
import pomBaseline from "../../protocols/pomegranate-juice-oral/tests/baseline-70kg-2srv-high.test.json";
import pomGateAge from "../../protocols/pomegranate-juice-oral/tests/gate-fail-age.test.json";
import pomGateAttest from "../../protocols/pomegranate-juice-oral/tests/gate-fail-attestation.test.json";
import pomHardstop from "../../protocols/pomegranate-juice-oral/tests/hardstop-single-serving.test.json";
import pomIncrement from "../../protocols/pomegranate-juice-oral/tests/increment-rounding.test.json";
import pomNoSyrup from "../../protocols/pomegranate-juice-oral/tests/no-syrup-single-serving.test.json";
import pomSenior from "../../protocols/pomegranate-juice-oral/tests/senior-adjustment.test.json";
import pomSeniorSyrup from "../../protocols/pomegranate-juice-oral/tests/senior-with-syrup.test.json";
import pomUnitConv from "../../protocols/pomegranate-juice-oral/tests/unit-conversion-lbs.test.json";
import pomWarning from "../../protocols/pomegranate-juice-oral/tests/warning-only.test.json";

// Dragon's Breath vectors
import dbBaseline from "../../protocols/dragons-breath-oral/tests/baseline-70kg-tier8.test.json";
import dbUnitConv from "../../protocols/dragons-breath-oral/tests/unit-conversion-lbs.test.json";
import dbMicrodose from "../../protocols/dragons-breath-oral/tests/microdose-tier1.test.json";
import dbHardstop from "../../protocols/dragons-breath-oral/tests/regulatory-hardstop.test.json";
import dbGateAttest from "../../protocols/dragons-breath-oral/tests/gate-fail-attestation.test.json";

const allVectors: TestVector[] = [
  grapeBaseline,
  grapeBoundaryAt,
  grapeBoundaryOver,
  grapeGateDragon,
  grapeGateAttest,
  grapeHardstop,
  grapeNoBreakfast,
  grapeRounding,
  grapeUnitConv,
  pomBaseline,
  pomGateAge,
  pomGateAttest,
  pomHardstop,
  pomIncrement,
  pomNoSyrup,
  pomSenior,
  pomSeniorSyrup,
  pomUnitConv,
  pomWarning,
  dbBaseline,
  dbUnitConv,
  dbMicrodose,
  dbHardstop,
  dbGateAttest,
] as unknown as TestVector[];

// ─── Comparison helper ────────────────────────────────────────

function compareValue(
  actual: ScopeValue,
  expected: number | string | boolean,
  label: string
) {
  if (actual instanceof Decimal) {
    const expectedDecimal = new Decimal(String(expected));
    expect(
      actual.eq(expectedDecimal),
      `${label}: expected ${expected}, got ${actual.toString()}`
    ).toBe(true);
  } else if (typeof actual === "boolean") {
    expect(actual, `${label}`).toBe(expected);
  } else {
    expect(actual, `${label}`).toBe(expected);
  }
}

// ─── Test runner ──────────────────────────────────────────────

for (const vector of allVectors) {
  const protocol = protocols[vector.protocolRef];
  if (!protocol) {
    throw new Error(
      `Test vector '${vector.id}' references unknown protocol '${vector.protocolRef}'`
    );
  }

  describe(`[${vector.protocolRef}] ${vector.id}`, () => {
    it(vector.description, () => {
      const result = run({
        protocol,
        protocolHash: "sha256:test-harness",
        gates: vector.gates,
        fields: vector.inputs,
      });

      // Gate failure tests
      if (vector.expect.gateFailures && vector.expect.gateFailures.length > 0) {
        expect(result.error).toBeDefined();
        for (const gateId of vector.expect.gateFailures) {
          const gateResult = result.gateResults.find(
            (g) => g.gateId === gateId
          );
          expect(
            gateResult?.passed,
            `Gate '${gateId}' should have failed`
          ).toBe(false);
        }
        return; // Gate failure tests don't check outputs
      }

      // No computation error expected
      expect(result.error).toBeUndefined();

      // Check outputs
      if (vector.expect.outputs) {
        for (const [key, expected] of Object.entries(vector.expect.outputs)) {
          const actual = result.outputs[key];
          expect(
            actual,
            `Output '${key}' should exist`
          ).toBeDefined();
          compareValue(actual, expected, `output.${key}`);
        }
      }

      // Check intermediates
      if (vector.expect.intermediates) {
        for (const [key, expected] of Object.entries(
          vector.expect.intermediates
        )) {
          const actual = result.intermediates[key];
          expect(
            actual,
            `Intermediate '${key}' should exist`
          ).toBeDefined();
          compareValue(actual, expected, `intermediate.${key}`);
        }
      }

      // Check warnings
      if (vector.expect.warnings !== undefined) {
        expect(result.warnings).toEqual(vector.expect.warnings);
      }

      // Check hard stops
      if (vector.expect.hardStops !== undefined) {
        expect(result.hardStops).toEqual(vector.expect.hardStops);
      }
    });
  });
}
