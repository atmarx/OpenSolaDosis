/**
 * Protocol Test Harness
 *
 * Discovers every protocol and every tests/*.test.json under protocols/ and
 * runs each vector through the engine.  Nothing is registered by hand: a new
 * protocol's vectors run the moment the files exist, and a protocol with no
 * vectors fails here (and in build/validate.ts).
 */
import { describe, it, expect } from "vitest";
import { checkVector } from "./vectors";
import { ProtocolSchema, TestVectorSchema } from "./schema";
import type { Protocol, TestVector } from "./types";

const protocolFiles = import.meta.glob<{ default: unknown }>("../../protocols/**/*.protocol.json", { eager: true });
const vectorFiles = import.meta.glob<{ default: unknown }>("../../protocols/**/tests/*.test.json", { eager: true });

const protocols = new Map<string, { protocol: Protocol; dir: string }>();
for (const [path, mod] of Object.entries(protocolFiles)) {
  const protocol = ProtocolSchema.parse(mod.default) as Protocol;
  protocols.set(`${protocol.protocolId}@${protocol.version}`, { protocol, dir: path.replace(/\/[^/]+$/, "") });
}

const vectors: { path: string; vector: TestVector }[] = Object.entries(vectorFiles).map(([path, mod]) => ({
  path,
  vector: TestVectorSchema.parse(mod.default) as TestVector,
}));

describe("harness discovery", () => {
  it("finds protocols", () => expect(protocols.size).toBeGreaterThan(0));

  for (const [ref, { dir }] of protocols) {
    it(`${ref} has test vectors`, () => {
      expect(vectors.some((v) => v.path.startsWith(`${dir}/tests/`) && v.vector.protocolRef === ref)).toBe(true);
    });
  }
});

for (const { path, vector } of vectors) {
  describe(`[${vector.protocolRef}] ${vector.id}`, () => {
    it(vector.description, () => {
      const entry = protocols.get(vector.protocolRef);
      expect(entry, `${path} references unknown protocol '${vector.protocolRef}'`).toBeDefined();
      expect(path.startsWith(`${entry!.dir}/tests/`), `${path} lives outside ${entry!.dir}/tests`).toBe(true);
      expect(checkVector(entry!.protocol, vector)).toEqual([]);
    });
  });
}
