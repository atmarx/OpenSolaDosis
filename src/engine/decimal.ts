import Decimal from "decimal.js";

// ─── Engine Decimal Configuration ─────────────────────────────
//
// Working precision is 40 significant digits.  Division can still leave
// representation residue at the last digit — 10 / 7 * 7 comes out as
// 9.999…98 at any finite precision — and a "round down for safety" rule
// would then turn an exact 10 into 9.9.  So before any value is rounded,
// compared against a hard stop, or shown, it is settled to 30 significant
// digits.  That's ten guard digits below working precision and still far
// beyond anything clinically meaningful.

export const WORKING_PRECISION = 40;
export const SETTLED_DIGITS = 30;

Decimal.set({ precision: WORKING_PRECISION, rounding: Decimal.ROUND_HALF_EVEN });

/** Strip sub-guard-digit residue left by division. */
export function settle(value: Decimal): Decimal {
  return value.toSignificantDigits(SETTLED_DIGITS, Decimal.ROUND_HALF_EVEN);
}

/** Plain positional notation — never exponent form (no "1e-7" in a record). */
export function display(value: Decimal): string {
  return settle(value).toFixed();
}

/** Strict decimal literal: optional sign, digits, optional fraction.  No exponents, no hex, no blanks. */
const DECIMAL_LITERAL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/**
 * Build a Decimal from user or protocol input without passing through a
 * native float.  Accepts a string literal (preferred) or a finite JS number
 * (protocol JSON).  Throws on anything else.
 */
export function toDecimal(raw: unknown, what: string): Decimal {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) throw new Error(`${what} is not a finite number`);
    return new Decimal(String(raw));
  }
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!DECIMAL_LITERAL.test(s)) throw new Error(`${what} is not a valid number: '${raw}'`);
    return new Decimal(s);
  }
  throw new Error(`${what} must be a number`);
}

export default Decimal;
