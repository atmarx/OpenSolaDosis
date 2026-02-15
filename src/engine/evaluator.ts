import Decimal from "decimal.js";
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
  if (v instanceof Decimal) return v.toString();
  if (typeof v === "boolean") return v.toString();
  return `"${v}"`;
}

// ─── Evaluator ────────────────────────────────────────────────

export interface EvalResult {
  value: ScopeValue;
  substituted: string;
}

export function evaluate(ast: ASTNode, scope: Scope): EvalResult {
  return evalNode(ast, scope);
}

function evalNode(node: ASTNode, scope: Scope): EvalResult {
  switch (node.type) {
    case "number":
      return {
        value: new Decimal(node.value),
        substituted: node.value,
      };

    case "boolean":
      return {
        value: node.value,
        substituted: node.value.toString(),
      };

    case "string":
      return {
        value: node.value,
        substituted: `"${node.value}"`,
      };

    case "identifier": {
      const value = scope.get(node.name);
      if (value === undefined) {
        throw new EvalError(`Unknown variable '${node.name}'`);
      }
      return {
        value,
        substituted: formatValue(value),
      };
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
): EvalResult {
  const operand = evalNode(node.operand, scope);

  if (node.operator === "!") {
    if (typeof operand.value !== "boolean") {
      throw new EvalError(
        `Type error: cannot apply '!' to ${typeOf(operand.value)}`
      );
    }
    return {
      value: !operand.value,
      substituted: `!${operand.substituted}`,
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
    substituted: `-${operand.substituted}`,
  };
}

function evalBinary(
  node: Extract<ASTNode, { type: "binary" }>,
  scope: Scope
): EvalResult {
  const left = evalNode(node.left, scope);
  const right = evalNode(node.right, scope);
  const op = node.operator;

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
      substituted: `${left.substituted} ${op} ${right.substituted}`,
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
      substituted: `${left.substituted} ${op} ${right.substituted}`,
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
      substituted: `${left.substituted} ${op} ${right.substituted}`,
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
    substituted: `${left.substituted} ${op} ${right.substituted}`,
  };
}
