import { formatPrice } from "~/lib/utils";

export type CoursePriceInput = {
  listPrice: number;
  purchasingPowerPrice: number;
  tierLabel: string;
};

export type CoursePriceDescription = {
  priceLabel: string;
  originalPriceLabel: string | null;
  discountLabel: string | null;
};

/**
 * What the course page shows for a course's price: the price the student
 * pays, and, when their country earns a Purchasing-Power discount, the list
 * price struck through and a badge naming the tier. Prices are in cents.
 */
export function describeCoursePrice({
  listPrice,
  purchasingPowerPrice,
  tierLabel,
}: CoursePriceInput): CoursePriceDescription {
  const priceLabel = formatPrice(purchasingPowerPrice);
  if (purchasingPowerPrice >= listPrice) {
    return { priceLabel, originalPriceLabel: null, discountLabel: null };
  }
  return {
    priceLabel,
    originalPriceLabel: formatPrice(listPrice),
    discountLabel: `${tierLabel} — PPP discount`,
  };
}
