import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { applyRounding } from "./rounding";

describe("rounding", () => {
  describe("decimal places", () => {
    it("rounds to 1 decimal place halfUp", () => {
      expect(
        applyRounding(new Decimal("279.44"), { mode: "halfUp", decimals: 1 }).toString()
      ).toBe("279.4");
    });

    it("rounds 0.5 up with halfUp", () => {
      expect(
        applyRounding(new Decimal("279.45"), { mode: "halfUp", decimals: 1 }).toString()
      ).toBe("279.5");
    });

    it("rounds 0.5 to even with halfEven (banker's rounding)", () => {
      expect(
        applyRounding(new Decimal("2.5"), { mode: "halfEven", decimals: 0 }).toString()
      ).toBe("2");
      expect(
        applyRounding(new Decimal("3.5"), { mode: "halfEven", decimals: 0 }).toString()
      ).toBe("4");
    });

    it("floor always rounds down", () => {
      expect(
        applyRounding(new Decimal("2.9"), { mode: "floor", decimals: 0 }).toString()
      ).toBe("2");
    });

    it("ceil always rounds up", () => {
      expect(
        applyRounding(new Decimal("2.1"), { mode: "ceil", decimals: 0 }).toString()
      ).toBe("3");
    });

    it("truncate removes decimals", () => {
      expect(
        applyRounding(new Decimal("2.999"), { mode: "truncate", decimals: 1 }).toString()
      ).toBe("2.9");
    });
  });

  describe("increment rounding", () => {
    it("rounds to nearest 0.5 (down)", () => {
      expect(
        applyRounding(new Decimal("85.2"), { mode: "halfUp", increment: 0.5 }).toString()
      ).toBe("85");
    });

    it("rounds to nearest 0.5 (up)", () => {
      expect(
        applyRounding(new Decimal("85.3"), { mode: "halfUp", increment: 0.5 }).toString()
      ).toBe("85.5");
    });

    it("rounds 85.5166... to 85.5 with increment 0.5", () => {
      expect(
        applyRounding(
          new Decimal("85.51666666666666666"),
          { mode: "halfUp", increment: 0.5 }
        ).toString()
      ).toBe("85.5");
    });

    it("rounds to nearest 0.25 (syringe increments)", () => {
      expect(
        applyRounding(new Decimal("1.37"), { mode: "halfUp", increment: 0.25 }).toString()
      ).toBe("1.25");
    });

    it("rounds to nearest 0.25 (up)", () => {
      expect(
        applyRounding(new Decimal("1.38"), { mode: "halfUp", increment: 0.25 }).toString()
      ).toBe("1.5");
    });

    it("increment takes precedence over decimals", () => {
      const result = applyRounding(new Decimal("85.51666"), {
        mode: "halfUp",
        decimals: 2,
        increment: 0.5,
      });
      // Should use increment, not decimals
      expect(result.toString()).toBe("85.5");
    });

    it("139.706... rounds to 139.5 with increment 0.5", () => {
      expect(
        applyRounding(
          new Decimal("139.70658432"),
          { mode: "halfUp", increment: 0.5 }
        ).toString()
      ).toBe("139.5");
    });
  });

  describe("no rounding spec", () => {
    it("returns value unchanged when no decimals or increment", () => {
      const value = new Decimal("3.14159");
      expect(
        applyRounding(value, { mode: "halfUp" }).toString()
      ).toBe("3.14159");
    });
  });
});
