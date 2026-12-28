import type { JSX } from "react"

import { usePendingLicenseView } from "~/src/hooks/license/use-pending-license-view"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const SupportPerksPending = (): JSX.Element | undefined => {
  const view = usePendingLicenseView()

  if (view.supportPerks.length === 0) {
    return
  }

  return (
    <Card className="lg:col-span-3">
      <CardHeaderPending />
      <CardContent>
        <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
          {view.supportPerks.map((perk) => (
            <div className="flex flex-col items-start gap-3 rounded-md border border-border p-4" key={perk}>
              <Skeleton className="h-lh w-36 scale-y-70 text-body-sm" />
              <TextLinesPending className="text-body-sm" />
              <Skeleton className="h-7 w-40 rounded-md" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
