import { useQueryClient } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { hasReachedTier, isLicenseTier } from "~/src/modules/license/license.upgrades"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { TIER_SUPPORT_PERKS } from "~/src/data/license"

import { hasIssuedKey } from "~/src/lib/license-summary"

export const usePendingLicenseView = () => {
  const queryClient = useQueryClient()

  const { checkoutId = "", tier } = useLocation({ select: (location) => licenseSearchSchema.parse(location.search) })

  const license = queryClient.getQueryData(currentLicenseQuery.queryKey)?.license
  const hasActiveLicense = license?.status === LICENSE_STATUS.ACTIVE
  const isAwaitingPayment = checkoutId.length > 0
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
    supportPerks: isManaging ? TIER_SUPPORT_PERKS[license.tier] : [],
  }
}
