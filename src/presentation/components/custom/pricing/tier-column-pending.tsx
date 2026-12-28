import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import type { License } from "~/src/modules/license/license.types"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"
import { TierFeaturesPending } from "~/src/presentation/components/custom/pricing/tier-features-pending"

export const TierColumnPending = ({ tier }: Readonly<{ tier: License["select"]["tier"] }>): JSX.Element => {
  const isFeatured = tier === PRICING.FEATURED_TIER

  return (
    <div
      className={cn("flex flex-col border-border not-last:border-b @2xl:not-last:border-r @2xl:not-last:border-b-0", {
        "bg-background": !isFeatured,
        "bg-card": isFeatured,
      })}
    >
      <div
        className={cn("h-10 items-center border-b border-border px-7 @2xl:flex @2xl:px-8", {
          "flex border-t-2 border-t-ring": isFeatured,
          hidden: !isFeatured,
        })}
      >
        {isFeatured && <Skeleton className="h-lh w-24 scale-y-70 text-spec" />}
      </div>
      <div className="flex flex-1 flex-col p-7 @2xl:p-8">
        <Skeleton className="h-lh w-20 scale-y-70 text-title" />
        <TextLinesPending className="mt-1.5 text-body-sm @2xl:min-h-12" />
        <Skeleton className="mt-7 h-lh w-28 scale-y-70 text-price" />
        <TextLinesPending className="mt-3 text-body-sm @2xl:min-h-12" />
        <div className="mt-7 @2xl:order-last @2xl:mt-auto @2xl:pt-12">
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
        <TierFeaturesPending tier={tier} />
      </div>
    </div>
  )
}
