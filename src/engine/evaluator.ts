import Decimal, { display } from "./decimal";
import type { ASTNode, Scope, ScopeValue } from "./types";

// ─── Evaluation Error ─────────────────────────────────────────

export class EvalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EvalError";
  }
}

// ─── Type Helpers ─────────────────────────────────────────────

function isDecimal(v: ScopeValue): v is Decimal {
  return v instanceof Decimal;
}

function typeOf(v: ScopeValue): "number" | "boolean" | "string" {
  if (v instanceof Decimal) return "number";
  if (typeof v === "boolean") return "boolean";
  return "string";
}

function formatValue(v: ScopeValue): string {
  if (v instanceof Decimal) return display(v);
  if (typeof v === "string" && /["\\]/.test(v)) {
    // Can't be printed between quotes faithfully; a checker would re-parse
    // something else.  Refuse rather than show a misleading line.
    throw new EvalError(`Text value contains '"' or '\\' and can't be shown faithfully in the transcript`);
  }
  if (typeof v === "boolean") return v.toString();
  return `"${v}"`;
}

// ─── Evaluator ────────────────────────────────────────────────

export interface EvalResult {
  value: ScopeValue;
  substituted: string;
}

// ─── Substitution Rendering ───────────────────────────────────
//
// The substituted line is the thing a second checker redoes by hand, so it
// must parse back to the same tree.  Each rendered fragment carries the
// binding strength of its outermost operator; a child gets parentheses
// whenever it binds looser than its parent needs.  Right operands of the
// same precedence are wrapped too, so `a - (b - c)` and `a / (b * c)`
// keep their grouping, and negative values are wrapped wherever they'd sit
// next to an operator (`5 - (-3)`, not `5 - -3`).

const PREC_ATOM = 7;
const PREC_UNARY = 6;

const BINARY_PREC: Record<string, number> = {
  "||": 1,
  "&&": 2,
  "==": 3, "!=": 3, "<": 3, ">": 3, "<=": 3, ">=": 3,
  "+": 4, "-": 4,
  "*": 5, "/": 5,
};

interface Rendered extends EvalResult {
  prec: number;
}

function wrap(r: Rendered, needAbove: number): string {
  return r.prec > needAbove ? r.substituted : `(${r.substituted})`;
}

function leaf(value: ScopeValue, text: string): Rendered {
  const negative = value instanceof Decimal && value.isNegative() && !value.isZero();
  return { value, substituted: text, prec: negative ? PREC_UNARY : PREC_ATOM };
}

export function evaluate(ast: ASTNode, scope: Scope): EvalResult {
  const { value, substituted } = evalNode(ast, scope);
  return { value, substituted };
}

function evalNode(node: ASTNode, scope: Scope): Rendered {
  switch (node.type) {
    case "number":
      return leaf(new Decimal(node.value), node.value);

    case "boolean":
      return leaf(node.value, node.value.toString());

    case "string":
      return leaf(node.value, `"${node.value}"`);

    case "identifier": {
      const value = scope.get(node.name);
      if (value === undefined) {
        throw new EvalError(`Unknown variable '${node.name}'`);
      }
      return leaf(value, formatValue(value));
    }

    case "unary":
      return evalUnary(node, scope);

    case "binary":
      return evalBinary(node, scope);
  }
}

function evalUnary(
  node: Extract<ASTNode, { type: "unary" }>,
  scope: Scope
): Rendered {
  const operand = evalNode(node.operand, scope);

  if (node.operator === "!") {
    if (typeof operand.value !== "boolean") {
      throw new EvalError(
        `Type error: cannot apply '!' to ${typeOf(operand.value)}`
      );
    }
    return {
      value: !operand.value,
      substituted: `!${wrap(operand, PREC_UNARY)}`,
      prec: PREC_UNARY,
    };
  }

  // Unary minus
  if (!isDecimal(operand.value)) {
    throw new EvalError(
      `Type error: cannot apply unary '-' to ${typeOf(operand.value)}`
    );
  }
  return {
    value: operand.value.neg(),
    substituted: `-${wrap(operand, PREC_UNARY)}`,
    prec: PREC_UNARY,
  };
}

function evalBinary(
  node: Extract<ASTNode, { type: "binary" }>,
  scope: Scope
): Rendered {
  const left = evalNode(node.left, scope);
  const right = evalNode(node.right, scope);
  const op = node.operator;
  const prec = BINARY_PREC[op];
  // Left-associative: the left child may share our precedence, the right may
  // not.  Negative leaves (prec UNARY) are wrapped on the right side only.
  // Comparisons don't chain (the grammar has no `a < b == c`), so a
  // comparison on the left of another comparison needs parentheses too.
  const leftText = wrap(left, prec === 3 ? prec : prec - 1);
  const rightText = right.prec === PREC_UNARY ? `(${right.substituted})` : wrap(right, prec);
  const substituted = `${leftText} ${op} ${rightText}`;

  // Boolean operators
  if (op === "&&" || op === "||") {
    if (typeof left.value !== "boolean" || typeof right.value !== "boolean") {
      throw new EvalError(
        `Type error: cannot apply '${op}' to ${typeOf(left.value)} and ${typeOf(right.value)}`
      );
    }
    const result = op === "&&" ? left.value && right.value : left.value || right.value;
    return {
      value: result,
      substituted,
      prec,
    };
  }

  // Equality operators (any type, but must match)
  if (op === "==" || op === "!=") {
    const lt = typeOf(left.value);
    const rt = typeOf(right.value);
    if (lt !== rt) {
      throw new EvalError(
        `Type error: cannot apply '${op}' to ${lt} and ${rt}`
      );
    }

    let equal: boolean;
    if (isDecimal(left.value) && isDecimal(right.value)) {
      equal = left.value.eq(right.value);
    } else {
      equal = left.value === right.value;
    }

    return {
      value: op === "==" ? equal : !equal,
      substituted,
      prec,
    };
  }

  // Comparison operators (numeric only)
  if (["<", ">", "<=", ">="].includes(op)) {
    if (!isDecimal(left.value) || !isDecimal(right.value)) {
      throw new EvalError(
        `Type error: cannot apply '${op}' to ${typeOf(left.value)} and ${typeOf(right.value)}`
      );
    }
    let result: boolean;
    switch (op) {
      case "<":
        result = left.value.lt(right.value);
        break;
      case ">":
        result = left.value.gt(right.value);
        break;
      case "<=":
        result = left.value.lte(right.value);
        break;
      case ">=":
        result = left.value.gte(right.value);
        break;
      default:
        throw new EvalError(`Unknown comparison operator '${op}'`);
    }
    return {
      value: result,
      substituted,
      prec,
    };
  }

  // Arithmetic operators (numeric only)
  if (!isDecimal(left.value) || !isDecimal(right.value)) {
    throw new EvalError(
      `Type error: cannot apply '${op}' to ${typeOf(left.value)} and ${typeOf(right.value)}`
    );
  }

  if (op === "/" && right.value.isZero()) {
    throw new EvalError(`Division by zero`);
  }

  let result: Decimal;
  switch (op) {
    case "+":
      result = left.value.plus(right.value);
      break;
    case "-":
      result = left.value.minus(right.value);
      break;
    case "*":
      result = left.value.times(right.value);
      break;
    case "/":
      result = left.value.div(right.value);
      break;
    default:
      throw new EvalError(`Unknown arithmetic operator '${op}'`);
  }

  return {
    value: result,
    substituted,
    prec,
  };
}
