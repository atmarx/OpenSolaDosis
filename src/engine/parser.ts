import type { Token, ASTNode } from "./types";

// ─── Tokenizer ────────────────────────────────────────────────

const OPERATORS = [
  "||",
  "&&",
  "==",
  "!=",
  "<=",
  ">=",
  "<",
  ">",
  "+",
  "-",
  "*",
  "/",
  "!",
] as const;

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    // Skip whitespace
    if (/\s/.test(input[i])) {
      i++;
      continue;
    }

    // Numbers: digits, optional decimal point
    if (/[0-9]/.test(input[i])) {
      const start = i;
      while (i < input.length && /[0-9]/.test(input[i])) i++;
      if (i < input.length && input[i] === ".") {
        i++;
        if (i >= input.length || !/[0-9]/.test(input[i])) {
          throw new ParseError(
            `Expected digit after decimal point`,
            start,
            input
          );
        }
        while (i < input.length && /[0-9]/.test(input[i])) i++;
      }
      tokens.push({ type: "number", value: input.slice(start, i), pos: start });
      continue;
    }

    // Strings: double-quoted
    if (input[i] === '"') {
      const start = i;
      i++; // skip opening quote
      // No escapes: a literal can't contain '"' or '\\'.  Enum values and
      // string inputs are held to the same rule, so what the transcript
      // prints between quotes is always exactly the value.
      while (i < input.length && input[i] !== '"') {
        if (input[i] === "\\") {
          throw new ParseError(`Backslash is not allowed in string literals`, i, input);
        }
        i++;
      }
      if (i >= input.length) {
        throw new ParseError(`Unterminated string`, start, input);
      }
      const value = input.slice(start + 1, i); // content without quotes
      i++; // skip closing quote
      tokens.push({ type: "string", value, pos: start });
      continue;
    }

    // Identifiers and keywords (true/false)
    if (/[a-zA-Z_]/.test(input[i])) {
      const start = i;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) i++;
      const value = input.slice(start, i);
      if (value === "true" || value === "false") {
        tokens.push({ type: "boolean", value, pos: start });
      } else {
        tokens.push({ type: "identifier", value, pos: start });
      }
      continue;
    }

    // Parentheses
    if (input[i] === "(" || input[i] === ")") {
      tokens.push({ type: "paren", value: input[i], pos: i });
      i++;
      continue;
    }

    // Operators (try longest match first — 2-char before 1-char)
    let matched = false;
    for (const op of OPERATORS) {
      if (input.slice(i, i + op.length) === op) {
        tokens.push({ type: "operator", value: op, pos: i });
        i += op.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    throw new ParseError(`Unexpected character '${input[i]}'`, i, input);
  }

  tokens.push({ type: "eof", value: "", pos: i });
  return tokens;
}

// ─── Parse Error ──────────────────────────────────────────────

export class ParseError extends Error {
  readonly pos: number;
  readonly source: string;

  constructor(message: string, pos: number, source: string) {
    super(`${message} at position ${pos} in "${source}"`);
    this.name = "ParseError";
    this.pos = pos;
    this.source = source;
  }
}

// ─── Recursive Descent Parser ────────────────────────────────

/**
 * Nesting limit for parentheses and unary operators.  Real protocol
 * expressions nest a handful of levels; this keeps a pathological one from
 * blowing the JS stack (the evaluator and renderer recurse the same depth).
 */
export const MAX_NESTING = 64;

export function parse(input: string): ASTNode {
  const tokens = tokenize(input);
  let pos = 0;
  let depth = 0;

  function nest<T>(fn: () => T): T {
    if (++depth > MAX_NESTING) {
      throw new ParseError(`Expression nests deeper than ${MAX_NESTING} levels`, current().pos, input);
    }
    try {
      return fn();
    } finally {
      depth--;
    }
  }

  function current(): Token {
    return tokens[pos];
  }

  function advance(): Token {
    return tokens[pos++];
  }

  function expect(type: Token["type"], value?: string): Token {
    const tok = current();
    if (tok.type !== type || (value !== undefined && tok.value !== value)) {
      throw new ParseError(
        `Expected ${value ? `'${value}'` : type} but got ${tok.value ? `'${tok.value}'` : tok.type}`,
        tok.pos,
        input
      );
    }
    return advance();
  }

  // Expression = BooleanOr
  function parseExpression(): ASTNode {
    return nest(parseBooleanOr);
  }

  // BooleanOr = BooleanAnd ( "||" BooleanAnd )*
  function parseBooleanOr(): ASTNode {
    let left = parseBooleanAnd();
    while (current().type === "operator" && current().value === "||") {
      advance();
      const right = parseBooleanAnd();
      left = { type: "binary", operator: "||", left, right };
    }
    return left;
  }

  // BooleanAnd = Comparison ( "&&" Comparison )*
  function parseBooleanAnd(): ASTNode {
    let left = parseComparison();
    while (current().type === "operator" && current().value === "&&") {
      advance();
      const right = parseComparison();
      left = { type: "binary", operator: "&&", left, right };
    }
    return left;
  }

  // Comparison = Addition ( ( "==" | "!=" | "<" | ">" | "<=" | ">=" ) Addition )?
  function parseComparison(): ASTNode {
    let left = parseAddition();
    const tok = current();
    if (
      tok.type === "operator" &&
      ["==", "!=", "<", ">", "<=", ">="].includes(tok.value)
    ) {
      const op = advance().value as
        | "=="
        | "!="
        | "<"
        | ">"
        | "<="
        | ">=";
      const right = parseAddition();
      left = { type: "binary", operator: op, left, right };
    }
    return left;
  }

  // Addition = Multiplication ( ( "+" | "-" ) Multiplication )*
  function parseAddition(): ASTNode {
    let left = parseMultiplication();
    while (
      current().type === "operator" &&
      (current().value === "+" || current().value === "-")
    ) {
      const op = advance().value as "+" | "-";
      const right = parseMultiplication();
      left = { type: "binary", operator: op, left, right };
    }
    return left;
  }

  // Multiplication = Unary ( ( "*" | "/" ) Unary )*
  function parseMultiplication(): ASTNode {
    let left = parseUnary();
    while (
      current().type === "operator" &&
      (current().value === "*" || current().value === "/")
    ) {
      const op = advance().value as "*" | "/";
      const right = parseUnary();
      left = { type: "binary", operator: op, left, right };
    }
    return left;
  }

  // Unary = "!" Unary | "-" Unary | Primary
  function parseUnary(): ASTNode {
    const tok = current();
    if (tok.type === "operator" && tok.value === "!") {
      advance();
      const operand = nest(parseUnary);
      return { type: "unary", operator: "!", operand };
    }
    if (tok.type === "operator" && tok.value === "-") {
      advance();
      const operand = nest(parseUnary);
      return { type: "unary", operator: "-", operand };
    }
    return parsePrimary();
  }

  // Primary = Number | Boolean | String | Identifier | "(" Expression ")"
  function parsePrimary(): ASTNode {
    const tok = current();

    if (tok.type === "number") {
      advance();
      return { type: "number", value: tok.value };
    }

    if (tok.type === "boolean") {
      advance();
      return { type: "boolean", value: tok.value === "true" };
    }

    if (tok.type === "string") {
      advance();
      return { type: "string", value: tok.value };
    }

    if (tok.type === "identifier") {
      advance();
      return { type: "identifier", name: tok.value };
    }

    if (tok.type === "paren" && tok.value === "(") {
      advance();
      const expr = parseExpression();
      expect("paren", ")");
      return expr;
    }

    throw new ParseError(
      `Unexpected token '${tok.value}'`,
      tok.pos,
      input
    );
  }

  const ast = parseExpression();

  // Ensure we consumed all tokens
  if (current().type !== "eof") {
    throw new ParseError(
      `Unexpected token '${current().value}' after expression`,
      current().pos,
      input
    );
  }

  return ast;
}
