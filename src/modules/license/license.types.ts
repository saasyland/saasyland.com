import type * as zod from "zod"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { LICENSE } from "~/src/modules/license/license.constants"
import type { license } from "~/src/modules/license/license.schema"
import type { licenseZodSchemas } from "~/src/modules/license/license.zod"
import type { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"
import type { getCurrentLicenseKey } from "~/src/modules/license/use-cases/get-current-license-key"
import type { getLicenseCounts } from "~/src/modules/license/use-cases/get-license-counts"
import type { getUnlicensedOrders } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import type { getUpgradePrice } from "~/src/modules/license/use-cases/get-upgrade-price"
import type { getUserActivations } from "~/src/modules/license/use-cases/get-user-activations"
import type { getUserLicense } from "~/src/modules/license/use-cases/get-user-license"

export interface License {
  select: typeof license.$inferSelect
  insert: typeof license.$inferInsert
  userLicense: Awaited<ReturnType<typeof getUserLicense>>["license"]
  licenseCount: Awaited<ReturnType<typeof getLicenseCounts>>["rows"][number]
  unlicensedOrder: Awaited<ReturnType<typeof getUnlicensedOrders>>["rows"][number]
  currentKey: Awaited<ReturnType<typeof getCurrentLicenseKey>>
  currentMachines: Awaited<ReturnType<typeof getCurrentLicenseActivations>>
  userMachines: Awaited<ReturnType<typeof getUserActivations>>["machines"][number]
  firstUse: (typeof LICENSE.FIRST_USE)[keyof typeof LICENSE.FIRST_USE]
  issuedKey: Pick<License["select"], "tier"> & {
    readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  }
  revokedStatus: (typeof LICENSE.REVOKED_STATUSES)[number]
  summaryStatus: License["select"]["status"] | typeof LICENSE.KEY.PENDING
  upgradable: License["select"] & License["issuedKey"] & { readonly polarOrderId: NonNullable<License["select"]["polarOrderId"]> }
  upgrade: Pick<License["select"], "tier"> & { readonly origin: License["upgradeOrigin"] }
  upgradeNotice: (typeof LICENSE.UPGRADE_NOTICE)[License["revokedStatus"]]
  upgradeOffer: Extract<Awaited<ReturnType<typeof getUpgradePrice>>, { outcome: typeof READ_OUTCOME.READY }>["upgrade"]
  activationMeta: zod.output<typeof licenseZodSchemas.activationMeta>
  activationPlatform: zod.output<typeof licenseZodSchemas.activationPlatform>
  applicationNode: zod.output<typeof licenseZodSchemas.applicationNode>
  assignOrderForm: zod.input<typeof licenseZodSchemas.assignOrderForm>
  assignUnlicensedOrder: zod.input<typeof licenseZodSchemas.assignUnlicensedOrder>
  bundleMetadata: zod.output<typeof licenseZodSchemas.bundleMetadata>
  chargedAmounts: zod.output<typeof licenseZodSchemas.chargedAmounts>
  deactivateLicense: zod.input<typeof licenseZodSchemas.deactivateLicense>
  getUpgradePrice: zod.input<typeof licenseZodSchemas.getUpgradePrice>
  getUserActivations: zod.input<typeof licenseZodSchemas.getUserActivations>
  licenseGrant: zod.output<typeof licenseZodSchemas.licenseGrant>
  licenseSearch: zod.output<typeof licenseZodSchemas.licenseSearch>
  productNode: zod.output<typeof licenseZodSchemas.productNode>
  redirectTier: zod.output<typeof licenseZodSchemas.redirectTier>
  signedBundle: zod.output<typeof licenseZodSchemas.signedBundle>
  startCheckout: zod.input<typeof licenseZodSchemas.startCheckout>
  structuredData: zod.output<typeof licenseZodSchemas.structuredData>
  tierPrices: zod.output<typeof licenseZodSchemas.tierPrices>
  upgradeOrigin: zod.output<typeof licenseZodSchemas.upgradeOrigin>
  withdrawalConsent: zod.output<typeof licenseZodSchemas.withdrawalConsent>
}
