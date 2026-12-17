import { describe, type CoursePriceDescription } from "./lib/describe";

export type { CoursePriceDescription };

/**
 * What the course page shows for a course's price: the price the learner
 * pays, and, when their country earns a Purchasing-Power discount, the list
 * price and a badge naming the tier. Prices are in cents.
 */
export function describeCoursePrice(input: {
  listPrice: number;
  pppPrice: number;
  tierLabel: string;
}): CoursePriceDescription {
  return describe(input.listPrice, input.pppPrice, input.tierLabel);
}
