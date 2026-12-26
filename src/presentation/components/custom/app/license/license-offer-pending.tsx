import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseUnlocksPending } from "~/src/presentation/components/custom/app/license/course-unlocks-pending"
import { OfferedTiersPending } from "~/src/presentation/components/custom/app/license/offered-tiers-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const LicenseOfferPending = (): JSX.Element => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-col gap-1.5">
      <Skeleton className="h-lh w-48 scale-y-70 text-title" />
      <TextLinesPending className="text-body-sm" />
    </div>
    <OfferedTiersPending />
    <CourseUnlocksPending />
  </div>
)
