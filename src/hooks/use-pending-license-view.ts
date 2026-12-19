import { useQueryClient } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { hasReachedTier } from "~/src/modules/license/license.upgrades"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { TIER_SUPPORT_PERKS } from "~/src/data/license"

export const usePendingLicenseView = () => {
  const queryClient = useQueryClient()
  const search = useLocation({ select: (location) => licenseSearchSchema.parse(location.search) })

  const { checkoutId = "", tier = "" } = search
  const isAwaitingPayment = checkoutId.length > 0
  const hasChosenTier = tier.length > 0

  const license = queryClient.getQueryData(currentLicenseQuery.queryKey)?.license
  const hasLicense = Boolean(license)
  const hasActiveLicense = license?.status === LICENSE_STATUS.ACTIVE
  const isBuying = !isAwaitingPayment && !hasActiveLicense

  return {
    hasActivations: hasActiveLicense && typeof license.polarLicenseKeyId === "string",
    hasActiveLicense,
    hasLicense,
    hasPaymentActivated: isAwaitingPayment && hasReachedTier(license, search.tier),
    isAwaitingPayment,
    isBuying,
    showsChosenTier: isBuying && hasChosenTier,
    showsLicense: hasActiveLicense || (hasLicense && !isAwaitingPayment),
    showsUpgrade: !isAwaitingPayment && hasActiveLicense && hasChosenTier,
    supportPerks: !isAwaitingPayment && hasActiveLicense ? TIER_SUPPORT_PERKS[license.tier] : [],
  }
}
