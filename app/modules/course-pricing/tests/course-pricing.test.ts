import { describe, it, expect } from "vitest";
import { describeCoursePrice } from "../index";

describe("describeCoursePrice", () => {
  it("shows only the price when there is no discount", () => {
    expect(
      describeCoursePrice({
        listPrice: 4499,
        purchasingPowerPrice: 4499,
        tierLabel: "Full price",
      })
    ).toEqual({
      priceLabel: "$44.99",
      originalPriceLabel: null,
      discountLabel: null,
    });
  });

  it("shows the list price and the tier when the PPP price is lower", () => {
    expect(
      describeCoursePrice({
        listPrice: 4499,
        purchasingPowerPrice: 2250,
        tierLabel: "Tier 2",
      })
    ).toEqual({
      priceLabel: "$22.50",
      originalPriceLabel: "$44.99",
      discountLabel: "Tier 2 — PPP discount",
    });
  });

  it("counts a price one cent below the list price as discounted", () => {
    expect(
      describeCoursePrice({
        listPrice: 4499,
        purchasingPowerPrice: 4498,
        tierLabel: "Tier 1",
      }).originalPriceLabel
    ).toBe("$44.99");
  });

  it("labels a free course as Free with no discount", () => {
    expect(
      describeCoursePrice({
        listPrice: 0,
        purchasingPowerPrice: 0,
        tierLabel: "Tier 3",
      })
    ).toEqual({
      priceLabel: "Free",
      originalPriceLabel: null,
      discountLabel: null,
    });
  });
});
