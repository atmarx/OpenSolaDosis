import { describe, it, expect } from "vitest";
import { strictJsonIssues, parseStrictJson } from "./strict-json";

describe("strict JSON pre-flight (#8 duplicate keys)", () => {
  it("flags a trailing duplicate that would wipe constraints", () => {
    const text = '{\n  "constraints": [{"id": "max"}],\n  "steps": [],\n  "constraints": []\n}';
    const issues = strictJsonIssues(text);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ line: 4 });
    expect(issues[0].message).toMatch(/duplicate key 'constraints' in root \(first on line 2\)/);
    expect(() => parseStrictJson(text, "x.json")).toThrow(/Strict JSON check failed/);
  });

  it("flags duplicates in nested objects, not across siblings", () => {
    expect(strictJsonIssues('{"a": {"x": 1, "x": 2}, "b": {"x": 1}}')).toHaveLength(1);
    expect(strictJsonIssues('[{"x": 1}, {"x": 2}]')).toHaveLength(0);
  });

  it("treats escaped keys as the same key", () => {
    expect(strictJsonIssues('{"max": 1, "m\\u0061x": 2}')).toHaveLength(1);
  });

  it("flags numbers a double can't hold", () => {
    expect(strictJsonIssues('{"f": 0.1234567890123456789}')[0].message).toMatch(/19 significant digits/);
    expect(strictJsonIssues('{"f": 0.45359237, "g": 1000000, "h": 1e-7}')).toHaveLength(0);
  });

  it("flags non-NFC text, invisible controls and __proto__ (Vex round 2 #10, #11)", () => {
    expect(strictJsonIssues(JSON.stringify({ label: "Cafe\u0301" }))[0].message).toMatch(/NFC/);
    expect(strictJsonIssues(JSON.stringify({ label: "Caf\u00e9" }))).toEqual([]);
    expect(strictJsonIssues(JSON.stringify({ label: "dose \u202Egm 01" }))[0].message).toMatch(/U\+202E/);
    expect(strictJsonIssues('{"__proto__": {"max": 3500}}')[0].message).toMatch(/__proto__/);
  });

  it("accepts every shipped protocol", async () => {
    const files = import.meta.glob<string>("../../protocols/**/*.json", { query: "?raw", import: "default", eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(0);
    for (const [path, text] of Object.entries(files)) expect(strictJsonIssues(text), path).toEqual([]);
  });
});

describe("round 3: invisible-character and range gaps", () => {
  it.each([["ALM", "؜"], ["LSEP", " "], ["Hangul filler", "ㅤ"], ["tag", "\u{E0041}"], ["VS16", "️"], ["CGJ", "͏"], ["MVS", "᠎"]])(
    "flags %s",
    (_, ch) => expect(strictJsonIssues(JSON.stringify({ label: `a${ch}b` })).length).toBeGreaterThan(0)
  );
  it("flags numbers that underflow or overflow", () => {
    expect(strictJsonIssues('{"x": 1e-400}')[0].message).toMatch(/outside the range/);
    expect(strictJsonIssues('{"x": 1e400}')[0].message).toMatch(/outside the range/);
    expect(strictJsonIssues('{"x": 0.0}')).toEqual([]);
  });
});
