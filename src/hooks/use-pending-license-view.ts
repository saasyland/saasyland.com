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

  const license = queryClient.getQueryData(currentLicenseQuery.queryKey)?.license
  const hasActiveLicense = license?.status === LICENSE_STATUS.ACTIVE
  const isBuying = search.checkoutId === undefined && !hasActiveLicense

  const showsLicense = license !== undefined && (hasActiveLicense || search.checkoutId === undefined)

  return {
    hasActivations: hasActiveLicense && typeof license.polarLicenseKeyId === "string",
    hasActiveLicense,
    hasLicense: license !== undefined,
    hasPaymentActivated: search.checkoutId !== undefined && hasReachedTier(license, search.tier),
    isAwaitingPayment: search.checkoutId !== undefined,
    isBuying,
    showsChosenTier: isBuying && search.tier !== undefined,
    showsLicense,
    showsUpgrade: search.checkoutId === undefined && hasActiveLicense && search.tier !== undefined,
    supportPerks: search.checkoutId === undefined && hasActiveLicense ? TIER_SUPPORT_PERKS[license.tier] : [],
  }
}
