import { type ComponentProps, type JSX, Suspense } from "react"

import { UpgradeCard } from "~/src/presentation/components/custom/app/license/upgrade-card"
import { UpgradeOfferPending } from "~/src/presentation/components/custom/app/license/upgrade-offer-pending"

export const UpgradeOffer = (props: ComponentProps<typeof UpgradeCard>): JSX.Element => (
  <Suspense fallback={<UpgradeOfferPending />}>
    <UpgradeCard {...props} />
  </Suspense>
)
