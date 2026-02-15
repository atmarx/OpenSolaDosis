import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { tokenize, parse, ParseError } from "./parser";
import { evaluate, EvalError } from "./evaluator";
import type { Scope, ScopeValue } from "./types";

// ─── Helper ───────────────────────────────────────────────────

function eval_(expr: string, scope: Scope = new Map()) {
  const ast = parse(expr);
  return evaluate(ast, scope);
}

function evalNum(expr: string, scope: Scope = new Map()): string {
  const result = eval_(expr, scope);
  if (!(result.value instanceof Decimal)) {
    throw new Error(`Expected Decimal, got ${typeof result.value}`);
  }
  return result.value.toString();
}

function evalBool(expr: string, scope: Scope = new Map()): boolean {
  const result = eval_(expr, scope);
  if (typeof result.value !== "boolean") {
    throw new Error(`Expected boolean, got ${typeof result.value}`);
  }
  return result.value;
}

function evalStr(expr: string, scope: Scope = new Map()): string {
  const result = eval_(expr, scope);
  if (typeof result.value !== "string") {
    throw new Error(`Expected string, got ${typeof result.value}`);
  }
  return result.value;
}

// ─── Tokenizer ────────────────────────────────────────────────

describe("tokenizer", () => {
  it("tokenizes a simple arithmetic expression", () => {
    const tokens = tokenize("a * 3.5 + b");
    expect(tokens.map((t) => t.value)).toEqual(["a", "*", "3.5", "+", "b", ""]);
    expect(tokens.map((t) => t.type)).toEqual([
      "identifier",
      "operator",
      "number",
      "operator",
      "identifier",
      "eof",
    ]);
  });

  it("tokenizes boolean operators", () => {
    const tokens = tokenize("x && !y || z");
    expect(tokens.map((t) => t.value)).toEqual([
      "x",
      "&&",
      "!",
      "y",
      "||",
      "z",
      "",
    ]);
  });

  it("tokenizes comparison operators", () => {
    const tokens = tokenize("a >= 5 && b != 3");
    expect(tokens.map((t) => t.value)).toEqual([
      "a",
      ">=",
      "5",
      "&&",
      "b",
      "!=",
      "3",
      "",
    ]);
  });

  it("tokenizes strings", () => {
    const tokens = tokenize('"hello" == x');
    expect(tokens[0]).toMatchObject({ type: "string", value: "hello" });
  });

  it("tokenizes true and false as booleans", () => {
    const tokens = tokenize("true && false");
    expect(tokens[0]).toMatchObject({ type: "boolean", value: "true" });
    expect(tokens[2]).toMatchObject({ type: "boolean", value: "false" });
  });

  it("tokenizes parentheses", () => {
    const tokens = tokenize("(a + b) * c");
    expect(tokens.map((t) => t.value)).toEqual([
      "(",
      "a",
      "+",
      "b",
      ")",
      "*",
      "c",
      "",
    ]);
  });

  it("rejects unexpected characters", () => {
    expect(() => tokenize("a @ b")).toThrow(ParseError);
  });

  it("rejects unterminated strings", () => {
    expect(() => tokenize('"hello')).toThrow(ParseError);
  });

  it("rejects trailing decimal point", () => {
    expect(() => tokenize("3.")).toThrow(ParseError);
  });
});

// ─── Parser Structure ─────────────────────────────────────────

describe("parser", () => {
  it("parses a number literal", () => {
    const ast = parse("42");
    expect(ast).toEqual({ type: "number", value: "42" });
  });

  it("parses a decimal number", () => {
    const ast = parse("3.14");
    expect(ast).toEqual({ type: "number", value: "3.14" });
  });

  it("parses boolean literals", () => {
    expect(parse("true")).toEqual({ type: "boolean", value: true });
    expect(parse("false")).toEqual({ type: "boolean", value: false });
  });

  it("parses string literals", () => {
    expect(parse('"hello"')).toEqual({ type: "string", value: "hello" });
  });

  it("parses identifiers", () => {
    expect(parse("weight")).toEqual({ type: "identifier", name: "weight" });
  });

  it("parses binary arithmetic", () => {
    const ast = parse("a + b");
    expect(ast).toEqual({
      type: "binary",
      operator: "+",
      left: { type: "identifier", name: "a" },
      right: { type: "identifier", name: "b" },
    });
  });

  it("respects operator precedence: * before +", () => {
    const ast = parse("a + b * c");
    expect(ast).toEqual({
      type: "binary",
      operator: "+",
      left: { type: "identifier", name: "a" },
      right: {
        type: "binary",
        operator: "*",
        left: { type: "identifier", name: "b" },
        right: { type: "identifier", name: "c" },
      },
    });
  });

  it("respects parentheses overriding precedence", () => {
    const ast = parse("(a + b) * c");
    expect(ast).toMatchObject({
      type: "binary",
      operator: "*",
      left: {
        type: "binary",
        operator: "+",
      },
    });
  });

  it("parses unary negation", () => {
    const ast = parse("-a");
    expect(ast).toEqual({
      type: "unary",
      operator: "-",
      operand: { type: "identifier", name: "a" },
    });
  });

  it("parses unary not", () => {
    const ast = parse("!x");
    expect(ast).toEqual({
      type: "unary",
      operator: "!",
      operand: { type: "identifier", name: "x" },
    });
  });

  it("rejects trailing tokens", () => {
    expect(() => parse("a b")).toThrow(ParseError);
  });

  it("rejects empty input", () => {
    expect(() => parse("")).toThrow(ParseError);
  });

  it("comparison is non-associative (single comparison)", () => {
    const ast = parse("a < b");
    expect(ast).toMatchObject({
      type: "binary",
      operator: "<",
    });
  });
});

// ─── Evaluator: Arithmetic ────────────────────────────────────

describe("evaluator arithmetic", () => {
  it("evaluates addition", () => {
    expect(evalNum("2 + 3")).toBe("5");
  });

  it("evaluates subtraction", () => {
    expect(evalNum("10 - 3")).toBe("7");
  });

  it("evaluates multiplication", () => {
    expect(evalNum("4 * 2.5")).toBe("10");
  });

  it("evaluates division", () => {
    expect(evalNum("10 / 4")).toBe("2.5");
  });

  it("evaluates complex expression with precedence", () => {
    const scope: Scope = new Map([
      ["a", new Decimal("2")],
      ["b", new Decimal("3")],
    ]);
    expect(evalNum("a * 3.5 + b", scope)).toBe("10");
  });

  it("evaluates parenthesized expression", () => {
    expect(evalNum("(2 + 3) * 4")).toBe("20");
  });

  it("evaluates unary negation", () => {
    expect(evalNum("-5")).toBe("-5");
  });

  it("evaluates nested unary", () => {
    expect(evalNum("--5")).toBe("5");
  });

  it("throws on division by zero", () => {
    expect(() => evalNum("1 / 0")).toThrow(EvalError);
    expect(() => evalNum("1 / 0")).toThrow("Division by zero");
  });

  it("handles Decimal precision (no floating-point drift)", () => {
    // In IEEE 754: 0.1 + 0.2 = 0.30000000000000004
    expect(evalNum("0.1 + 0.2")).toBe("0.3");
  });

  it("handles weight * rate calculation", () => {
    const scope: Scope = new Map([
      ["weight", new Decimal("70")],
      ["baseMlPerKg", new Decimal("4")],
    ]);
    expect(evalNum("weight * baseMlPerKg", scope)).toBe("280");
  });
});

// ─── Evaluator: Boolean ───────────────────────────────────────

describe("evaluator boolean", () => {
  it("evaluates AND", () => {
    expect(evalBool("true && true")).toBe(true);
    expect(evalBool("true && false")).toBe(false);
  });

  it("evaluates OR", () => {
    expect(evalBool("false || true")).toBe(true);
    expect(evalBool("false || false")).toBe(false);
  });

  it("evaluates NOT", () => {
    expect(evalBool("!true")).toBe(false);
    expect(evalBool("!false")).toBe(true);
  });

  it("evaluates compound boolean expression", () => {
    const scope: Scope = new Map([
      ["a", true],
      ["b", false],
    ]);
    expect(evalBool("a && !b", scope)).toBe(true);
  });

  it("boolean precedence: && before ||", () => {
    // false || true && true → false || (true && true) → true
    expect(evalBool("false || true && true")).toBe(true);
  });
});

// ─── Evaluator: Comparison ────────────────────────────────────

describe("evaluator comparison", () => {
  it("evaluates less than", () => {
    expect(evalBool("3 < 5")).toBe(true);
    expect(evalBool("5 < 3")).toBe(false);
  });

  it("evaluates greater than", () => {
    expect(evalBool("5 > 3")).toBe(true);
  });

  it("evaluates less than or equal", () => {
    expect(evalBool("3 <= 3")).toBe(true);
    expect(evalBool("4 <= 3")).toBe(false);
  });

  it("evaluates greater than or equal", () => {
    expect(evalBool("3 >= 3")).toBe(true);
  });

  it("evaluates numeric equality", () => {
    expect(evalBool("5 == 5")).toBe(true);
    expect(evalBool("5 == 6")).toBe(false);
  });

  it("evaluates numeric inequality", () => {
    expect(evalBool("5 != 6")).toBe(true);
  });

  it("evaluates string equality", () => {
    expect(evalBool('"hello" == "hello"')).toBe(true);
    expect(evalBool('"hello" == "world"')).toBe(false);
  });

  it("evaluates boolean equality", () => {
    expect(evalBool("true == true")).toBe(true);
    expect(evalBool("true == false")).toBe(false);
  });

  it("evaluates string inequality", () => {
    expect(evalBool('"a" != "b"')).toBe(true);
  });

  it("comparison with variables", () => {
    const scope: Scope = new Map([
      ["age", new Decimal("65")],
      ["threshold", new Decimal("65")],
    ]);
    expect(evalBool("age >= threshold", scope)).toBe(true);
  });
});

// ─── Evaluator: Type Errors ───────────────────────────────────

describe("evaluator type errors", () => {
  it("rejects string + number", () => {
    const scope: Scope = new Map<string, ScopeValue>([
      ["a", "hello"],
      ["b", new Decimal("5")],
    ]);
    expect(() => evalNum("a + b", scope)).toThrow(EvalError);
    expect(() => eval_("a + b", scope)).toThrow("Type error");
  });

  it("rejects boolean arithmetic", () => {
    expect(() => eval_("true + 1")).toThrow(EvalError);
  });

  it("rejects NOT on number", () => {
    expect(() => eval_("!5")).toThrow(EvalError);
  });

  it("rejects unary minus on boolean", () => {
    expect(() => eval_("-true")).toThrow(EvalError);
  });

  it("rejects AND on numbers", () => {
    expect(() => eval_("1 && 2")).toThrow(EvalError);
  });

  it("rejects comparison of string and number", () => {
    const scope: Scope = new Map<string, ScopeValue>([
      ["a", "hello"],
      ["b", new Decimal("5")],
    ]);
    expect(() => eval_("a == b", scope)).toThrow(EvalError);
  });

  it("rejects numeric comparison on strings", () => {
    expect(() => eval_('"a" < "b"')).toThrow(EvalError);
  });
});

// ─── Evaluator: Scope ─────────────────────────────────────────

describe("evaluator scope", () => {
  it("resolves variables from scope", () => {
    const scope: Scope = new Map([["x", new Decimal("42")]]);
    expect(evalNum("x", scope)).toBe("42");
  });

  it("throws on unknown variable", () => {
    expect(() => eval_("unknown")).toThrow(EvalError);
    expect(() => eval_("unknown")).toThrow("Unknown variable 'unknown'");
  });

  it("resolves string variable", () => {
    const scope: Scope = new Map([["name", "hello"]]);
    expect(evalStr("name", scope)).toBe("hello");
  });

  it("resolves boolean variable", () => {
    const scope: Scope = new Map([["flag", true]]);
    expect(evalBool("flag", scope)).toBe(true);
  });
});

// ─── Evaluator: Substitution Strings ──────────────────────────

describe("evaluator substitution", () => {
  it("substitutes variable values in output", () => {
    const scope: Scope = new Map([
      ["a", new Decimal("2")],
      ["b", new Decimal("3")],
    ]);
    const result = eval_("a + b", scope);
    expect(result.substituted).toBe("2 + 3");
  });

  it("substitutes string variable with quotes", () => {
    const scope: Scope = new Map([["x", "hello"]]);
    const result = eval_('x == "hello"', scope);
    expect(result.substituted).toBe('"hello" == "hello"');
  });

  it("substitutes boolean variable", () => {
    const scope: Scope = new Map([["flag", true]]);
    const result = eval_("!flag", scope);
    expect(result.substituted).toBe("!true");
  });
});

// ─── Real Protocol Expressions ────────────────────────────────

describe("real protocol expressions", () => {
  it("grape juice: weight * baseMlPerKg", () => {
    const scope: Scope = new Map([
      ["weight", new Decimal("70")],
      ["baseMlPerKg", new Decimal("4")],
    ]);
    expect(evalNum("weight * baseMlPerKg", scope)).toBe("280");
  });

  it("pomegranate: totalMl / servingCount", () => {
    const scope: Scope = new Map([
      ["totalMl", new Decimal("350")],
      ["servingCount", new Decimal("2")],
    ]);
    expect(evalNum("totalMl / servingCount", scope)).toBe("175");
  });

  it("pomegranate: senior reduction perServingMl * seniorReductionFactor", () => {
    const scope: Scope = new Map([
      ["perServingMl", new Decimal("175")],
      ["seniorReductionFactor", new Decimal("0.8")],
    ]);
    expect(evalNum("perServingMl * seniorReductionFactor", scope)).toBe("140");
  });

  it("pomegranate: age comparison age >= seniorAgeThreshold", () => {
    const scope: Scope = new Map([
      ["age", new Decimal("70")],
      ["seniorAgeThreshold", new Decimal("65")],
    ]);
    expect(evalBool("age >= seniorAgeThreshold", scope)).toBe(true);
  });

  it("grape juice: sweetness check sweetnessPreference == \"high\"", () => {
    const scope: Scope = new Map([["sweetnessPreference", "high"]]);
    expect(evalBool('sweetnessPreference == "high"', scope)).toBe(true);
  });

  it("grape juice: hadBreakfast conditional", () => {
    const scope: Scope = new Map([["hadBreakfast", true]]);
    expect(evalBool("hadBreakfast", scope)).toBe(true);
  });
});
