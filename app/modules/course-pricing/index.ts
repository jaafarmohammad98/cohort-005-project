import {
  describePrice,
  type CoursePriceDescription,
  type CoursePriceInput,
} from "./lib/describe";

export type { CoursePriceDescription, CoursePriceInput };

/**
 * What the course page shows for a course's price: the price the learner
 * pays, and, when their country earns a Purchasing-Power discount, the list
 * price struck through and a badge naming the tier. Prices are in cents.
 */
export function describeCoursePrice(
  input: CoursePriceInput
): CoursePriceDescription {
  return describePrice(input);
}
