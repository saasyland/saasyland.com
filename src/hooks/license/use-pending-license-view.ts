import { useQueryClient } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { hasIssuedKey, hasReachedTier, isLicenseTier } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

export const usePendingLicenseView = () => {
  const queryClient = useQueryClient()

  const { checkoutId, tier } = useLocation({ select: (location) => licenseZodSchemas.licenseSearch.parse(location.search) })

  const license = queryClient.getQueryData(currentLicenseQuery.queryKey)?.license
  const hasActiveLicense = license?.status === LICENSE.STATUS.ACTIVE
  const isAwaitingPayment = Boolean(checkoutId)
  const isBuying = !isAwaitingPayment && !hasActiveLicense
  const isManaging = !isAwaitingPayment && hasActiveLicense

  return {
    hasActivations: hasIssuedKey(license),
    hasActiveLicense,
    hasPaymentActivated: isAwaitingPayment && hasReachedTier(license, tier),
    isActivating: isAwaitingPayment && !hasActiveLicense,
    isAwaitingPayment,
    isBuying,
    isManaging,
    license,
    showsChosenTier: isBuying && isLicenseTier(tier),
    showsUpgrade: isManaging && isLicenseTier(tier),
    supportPerks: isManaging ? PRICING.TIER_SUPPORT_PERKS[license.tier] : [],
  }
}
