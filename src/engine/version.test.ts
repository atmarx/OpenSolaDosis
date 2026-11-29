import { it, expect } from "vitest";
import pkg from "../../package.json";
import { ENGINE_VERSION } from "./version";

it("ENGINE_VERSION matches package.json", () => {
  expect(ENGINE_VERSION).toBe(pkg.version);
});
