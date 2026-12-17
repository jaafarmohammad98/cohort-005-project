import { formatPrice } from "~/lib/utils";

export type CoursePriceDescription = {
  /** What the learner pays, e.g. "$44.99". */
  priceLabel: string;
  /** The list price, struck through, when a PPP discount applies. */
  originalPriceLabel: string | null;
  /** The badge under the price, when a PPP discount applies. */
  discountLabel: string | null;
};

export function describe(
  listPrice: number,
  pppPrice: number,
  tierLabel: string
): CoursePriceDescription {
  const priceLabel = formatPrice(pppPrice);
  if (pppPrice >= listPrice) {
    return { priceLabel, originalPriceLabel: null, discountLabel: null };
  }
  return {
    priceLabel,
    originalPriceLabel: formatPrice(listPrice),
    discountLabel: `${tierLabel} — PPP discount`,
  };
}
