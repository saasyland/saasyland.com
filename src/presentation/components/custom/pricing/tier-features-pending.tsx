import type { JSX } from "react"

import { isAvailable } from "~/src/modules/_core/utils/feature"
import { tierFeatureStatuses, tierFeaturesWith } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const TierFeaturesPending = ({ tier }: Readonly<{ tier: License["select"]["tier"] }>): JSX.Element => (
  <div className="mt-7 space-y-6 border-t border-border pt-7">
    {tierFeatureStatuses(tier).map((status) => (
      <div key={status}>
        <Skeleton className="h-lh w-24 scale-y-70 text-label" />
        <div className="mt-3 space-y-3">
          {tierFeaturesWith({ status, tier }).map((feature) => (
            <Skeleton className="h-lh w-4/5 scale-y-70 text-body-sm" key={feature.id} />
          ))}
          {isAvailable(status) && <Skeleton className="h-lh w-4/5 scale-y-70 text-body-sm" />}
        </div>
      </div>
    ))}
  </div>
)
