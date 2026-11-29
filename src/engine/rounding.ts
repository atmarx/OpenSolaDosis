import Decimal, { settle } from "./decimal";
import type { RoundingSpec } from "./types";

const ROUNDING_MODE: Record<RoundingSpec["mode"], Decimal.Rounding> = {
  halfUp: Decimal.ROUND_HALF_UP,
  halfEven: Decimal.ROUND_HALF_EVEN,
  floor: Decimal.ROUND_FLOOR,
  ceil: Decimal.ROUND_CEIL,
  truncate: Decimal.ROUND_DOWN,
};

export function applyRounding(raw: Decimal, spec: RoundingSpec): Decimal {
  const mode = ROUNDING_MODE[spec.mode];
  // Settle first so division residue (9.999…98) can't flip a floor/truncate.
  const value = settle(raw);

  // Increment rounding takes precedence over decimal-place rounding
  if (spec.increment !== undefined) {
    const increment = new Decimal(String(spec.increment));
    if (!increment.isFinite() || increment.lte(0)) {
      // Schema rejects this at build time; never silently produce NaN or flip direction.
      throw new Error(`Rounding increment must be positive, got ${spec.increment}`);
    }
    // Round to nearest multiple of increment:
    // result = round(value / increment) * increment
    return value.div(increment).toDecimalPlaces(0, mode).times(increment);
  }

  if (spec.decimals !== undefined) {
    return value.toDecimalPlaces(spec.decimals, mode);
  }

  // No rounding config — return as-is
  return value;
}
