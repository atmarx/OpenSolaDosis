import { describe, it, expect } from "vitest";
import Decimal from "./decimal";
import { convert, canConvert } from "./units";

describe("unit conversion", () => {
  it("converts lb to kg", () => {
    const { converted, factor } = convert(new Decimal("154"), "lb", "kg");
    // 154 * 0.45359237 = 69.85322498
    expect(converted.toDecimalPlaces(4).toString()).toBe("69.8532");
    expect(factor).toBe("0.45359237");
  });

  it("converts 176 lb to kg", () => {
    const { converted } = convert(new Decimal("176"), "lb", "kg");
    // 176 * 0.45359237 = 79.832...
    expect(converted.toDecimalPlaces(10).toString()).toBe("79.83225712");
  });

  it("converts kg to lb", () => {
    const { converted } = convert(new Decimal("70"), "kg", "lb");
    // 70 / 0.45359237 = 154.3235835...
    expect(converted.toDecimalPlaces(2).toString()).toBe("154.32");
  });

  it("converts mL to L", () => {
    const { converted } = convert(new Decimal("500"), "mL", "L");
    expect(converted.toString()).toBe("0.5");
  });

  it("converts L to mL", () => {
    const { converted } = convert(new Decimal("1.5"), "L", "mL");
    expect(converted.toString()).toBe("1500");
  });

  it("canConvert returns true for known conversions", () => {
    expect(canConvert("lb", "kg")).toBe(true);
    expect(canConvert("kg", "lb")).toBe(true);
  });

  it("canConvert works within a dimension and never across", () => {
    expect(canConvert("kg", "oz")).toBe(true);
    expect(canConvert("mcg", "g")).toBe(true);
    expect(canConvert("kg", "mL")).toBe(false);
    expect(canConvert("bananas", "kg")).toBe(false);
    expect(canConvert("constructor", "kg")).toBe(false);
    expect(canConvert("fl_oz", "mL")).toBe(false);
  });

  it("uses exact NIST definitions (Vex round 2 #8)", () => {
    expect(convert(new Decimal(1), "oz", "g").factor).toBe("28.349523125");
    expect(convert(new Decimal(1), "us_fl_oz", "mL").factor).toBe("29.5735295625");
    expect(convert(new Decimal(16), "oz", "lb").converted.eq(1)).toBe(true);
  });

  it("round-trips exactly", () => {
    for (const [a, b] of [["lb", "kg"], ["us_fl_oz", "mL"], ["oz", "g"], ["mcg", "mg"]]) {
      const there = convert(new Decimal("100"), a, b).converted;
      const back = convert(there, b, a).converted;
      expect(back.toSignificantDigits(30).eq(100), `${a}→${b}→${a}`).toBe(true);
    }
  });

  it("throws for unknown conversion", () => {
    expect(() => convert(new Decimal("1"), "bananas", "kg")).toThrow(
      "No conversion available"
    );
  });
});
