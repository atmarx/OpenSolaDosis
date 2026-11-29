import Decimal, { display } from "./decimal";

// ─── Unit Registry ────────────────────────────────────────────
//
// Each unit is defined once, exactly, against a base unit for its dimension
// (NIST SP 811 Appendix B / the 1959 international yard and pound).  Any
// conversion within a dimension is the ratio of two exact definitions,
// computed in Decimal, so there are no truncated reverse factors and
// lb → kg → lb round-trips exactly.  Units of different dimensions never
// convert.  US fluid ounce is named us_fl_oz: "fl oz" alone is ambiguous
// (US customary 29.57 mL, US nutrition labeling 30 mL, imperial 28.41 mL).

interface UnitDef {
  dimension: "mass" | "volume";
  /** Exact size in the dimension's base unit (g, mL), as a string. */
  toBase: string;
}

const UNITS: Record<string, UnitDef> = {
  mcg: { dimension: "mass", toBase: "0.000001" },
  mg: { dimension: "mass", toBase: "0.001" },
  g: { dimension: "mass", toBase: "1" },
  kg: { dimension: "mass", toBase: "1000" },
  lb: { dimension: "mass", toBase: "453.59237" }, // exact by definition
  oz: { dimension: "mass", toBase: "28.349523125" }, // avoirdupois, exact (lb / 16)
  mL: { dimension: "volume", toBase: "1" },
  L: { dimension: "volume", toBase: "1000" },
  us_fl_oz: { dimension: "volume", toBase: "29.5735295625" }, // exact (231 in³ / 128)
};

export function canConvert(fromUnit: string, toUnit: string): boolean {
  const a = Object.prototype.hasOwnProperty.call(UNITS, fromUnit) ? UNITS[fromUnit] : undefined;
  const b = Object.prototype.hasOwnProperty.call(UNITS, toUnit) ? UNITS[toUnit] : undefined;
  return !!a && !!b && a.dimension === b.dimension;
}

/** Exact factor from one unit to another, as Decimal. */
export function factorFor(fromUnit: string, toUnit: string): Decimal {
  if (!canConvert(fromUnit, toUnit)) {
    throw new Error(`No conversion available from '${fromUnit}' to '${toUnit}'`);
  }
  return new Decimal(UNITS[fromUnit].toBase).div(new Decimal(UNITS[toUnit].toBase));
}

export function convert(
  value: Decimal,
  fromUnit: string,
  toUnit: string
): { converted: Decimal; factor: string } {
  const factor = factorFor(fromUnit, toUnit);
  return { converted: value.times(factor), factor: display(factor) };
}
