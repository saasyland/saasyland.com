import { useSyncExternalStore } from "react"

import { isRegionalPricingDeclined, subscribeToRegionalPricingChoice } from "~/src/modules/license/license.regional-pricing"

export const useRegionalPricingDeclined = (): boolean =>
  useSyncExternalStore(subscribeToRegionalPricingChoice, isRegionalPricingDeclined, () => false)
