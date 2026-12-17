import type { ReactNode } from "react";
import { Link } from "react-router";
import type { CoursePriceDescription } from "~/modules/course-pricing";
import { Button } from "~/components/ui/button";
import { CoursePrice } from "~/components/course-price";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabsContentNoShift,
} from "~/components/ui/tabs";

type PurchaseProps = {
  courseSlug: string;
  signedIn: boolean;
  price: CoursePriceDescription;
};

export function purchaseLink(
  courseSlug: string,
  { signedIn, team }: { signedIn: boolean; team: boolean }
) {
  const path = `/courses/${courseSlug}/purchase${team ? "?mode=team" : ""}`;
  return signedIn ? path : `/signup?redirectTo=${encodeURIComponent(path)}`;
}

function PurchaseTabs({
  courseSlug,
  signedIn,
  price,
  priceSlot,
}: PurchaseProps & { priceSlot?: ReactNode }) {
  return (
    <Tabs defaultValue="self">
      <TabsList className="mb-4 w-full">
        <TabsTrigger value="self" className="flex-1 text-xs">
          Buy for Myself
        </TabsTrigger>
        <TabsTrigger value="team" className="flex-1 text-xs">
          Buy for Team
        </TabsTrigger>
      </TabsList>
      <TabsContentNoShift>
        <TabsContent value="self" forceMount>
          {priceSlot}
          <Link to={purchaseLink(courseSlug, { signedIn, team: false })}>
            <Button size="lg" className="w-full">
              Enroll Now — {price.priceLabel}
            </Button>
          </Link>
        </TabsContent>
        <TabsContent value="team" forceMount>
          {priceSlot}
          <Link to={purchaseLink(courseSlug, { signedIn, team: true })}>
            <Button size="lg" variant="outline" className="w-full">
              Buy for Your Team
            </Button>
          </Link>
        </TabsContent>
      </TabsContentNoShift>
    </Tabs>
  );
}

export function SidebarPurchase(props: PurchaseProps) {
  return (
    <PurchaseTabs
      {...props}
      priceSlot={
        <CoursePrice price={props.price} align="center" className="mb-3" />
      }
    />
  );
}

export function EnrollCallToAction(props: PurchaseProps) {
  return (
    <div className="mt-8 rounded-lg border bg-muted/50 p-6 sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h3 className="mb-1 text-lg font-semibold">Ready to get started?</h3>
          <p className="text-sm text-muted-foreground">
            Join this course and start learning today.
          </p>
        </div>
        <CoursePrice price={props.price} align="end" className="shrink-0" />
      </div>
      <PurchaseTabs {...props} />
    </div>
  );
}
