import { useSyncExternalStore } from "react"

import { isRegionalPricingDeclined, subscribeToRegionalPricingChoice } from "~/src/modules/license/license.pricing"

export const useRegionalPricingDeclined = (): boolean =>
  useSyncExternalStore(subscribeToRegionalPricingChoice, isRegionalPricingDeclined, () => false)
