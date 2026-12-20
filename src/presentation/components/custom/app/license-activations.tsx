import { type ComponentProps, type JSX, Suspense } from "react"

import { LicenseActivationsCard } from "~/src/presentation/components/custom/app/license-activations-card"
import { LicenseActivationsPending } from "~/src/presentation/components/custom/app/license-activations-pending"

export const LicenseActivations = (props: ComponentProps<typeof LicenseActivationsCard>): JSX.Element => (
  <Suspense fallback={<LicenseActivationsPending />}>
    <LicenseActivationsCard {...props} />
  </Suspense>
)
