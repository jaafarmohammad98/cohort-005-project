import type { CoursePriceDescription } from "~/modules/course-pricing";
import { cn } from "~/lib/utils";

export function CoursePrice({
  price,
  align,
  className,
}: {
  price: CoursePriceDescription;
  align: "center" | "end";
  className?: string;
}) {
  return (
    <div
      className={cn(
        align === "center" ? "text-center" : "text-right",
        className
      )}
    >
      {price.originalPriceLabel && (
        <div className="text-sm text-muted-foreground line-through">
          {price.originalPriceLabel}
        </div>
      )}
      <div className="text-2xl font-bold">{price.priceLabel}</div>
      {price.discountLabel && (
        <div className="mt-1 inline-block rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-300">
          {price.discountLabel}
        </div>
      )}
    </div>
  );
}
