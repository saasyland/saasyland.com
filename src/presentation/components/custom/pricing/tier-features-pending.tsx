import type { JSX } from "react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { tierFeatureStatuses, tierFeaturesWith } from "~/src/modules/license/license.features"

import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const TierFeaturesPending = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => (
  <div className="mt-7 space-y-6 border-t border-border pt-7">
    {tierFeatureStatuses(tier).map((status) => (
      <div key={status}>
        <Skeleton className="h-lh w-24 scale-y-70 text-label" />
        <div className="mt-3 space-y-3">
          {tierFeaturesWith({ status, tier }).map((feature) => (
            <Skeleton className="h-lh w-4/5 scale-y-70 text-body-sm" key={feature.id} />
          ))}
          {status === FEATURE_STATUS.AVAILABLE && <Skeleton className="h-lh w-4/5 scale-y-70 text-body-sm" />}
        </div>
      </div>
    ))}
  </div>
)
