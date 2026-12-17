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

export function describePrice({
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
