import Decimal from "decimal.js";

// ─── Unit Conversion Registry ─────────────────────────────────
// Keys are "fromUnit:toUnit". Values are string-typed factors
// for Decimal construction (no floating-point contamination).

const CONVERSIONS: Record<string, string> = {
  "lb:kg": "0.45359237",
  "kg:lb": "2.20462262",
  "oz:g": "28.3495231",
  "g:oz": "0.03527396195",
  "mg:g": "0.001",
  "g:mg": "1000",
  "mcg:mg": "0.001",
  "mg:mcg": "1000",
  "mL:L": "0.001",
  "L:mL": "1000",
  "fl_oz:mL": "29.5735296",
  "mL:fl_oz": "0.033814023",
};

export function canConvert(fromUnit: string, toUnit: string): boolean {
  return `${fromUnit}:${toUnit}` in CONVERSIONS;
}

export function convert(
  value: Decimal,
  fromUnit: string,
  toUnit: string
): { converted: Decimal; factor: string } {
  const key = `${fromUnit}:${toUnit}`;
  const factor = CONVERSIONS[key];
  if (!factor) {
    throw new Error(
      `No conversion available from '${fromUnit}' to '${toUnit}'`
    );
  }
  return {
    converted: value.times(new Decimal(factor)),
    factor,
  };
}
