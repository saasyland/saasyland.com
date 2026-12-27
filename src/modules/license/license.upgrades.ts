import * as zod from "zod"

import { LICENSE_CHECKOUT_METADATA, LICENSE_STATUS, LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import type { Order } from "~/src/modules/order/order.types"

export interface UpgradeOrigin {
  readonly order: string
  readonly tier: LicenseTier
}

export type UpgradableLicense = License["select"] & {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly polarOrderId: Order["select"]["id"]
}

export const upgradeOriginSchema = zod
  .object({
    [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: zod.string().min(1),
    [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_TIER]: zod.enum(LICENSE_TIERS),
  })
  .transform((metadata): UpgradeOrigin => ({
    order: metadata[LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_ORDER],
    tier: metadata[LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_TIER],
  }))

const TIER_SET = new Set<string>(LICENSE_TIERS)

export const isLicenseTier = (value: string | undefined): value is LicenseTier => TIER_SET.has(value ?? "")

export const isUpgrade = ({ from, to }: { readonly from: LicenseTier; readonly to: LicenseTier }): boolean =>
  LICENSE_TIERS.indexOf(to) > LICENSE_TIERS.indexOf(from)

export const higherTiers = (tier: LicenseTier): readonly LicenseTier[] =>
  LICENSE_TIERS.filter((candidate) => isUpgrade({ from: tier, to: candidate }))

export const lowerTiers = (tier: LicenseTier): LicenseTier[] =>
  LICENSE_TIERS.filter((candidate) => isUpgrade({ from: candidate, to: tier }))

export const hasReachedTier = <Licence extends Pick<License["select"], "status" | "tier">>(
  license: Licence | undefined,
  tier: LicenseTier | undefined,
): license is Licence => license?.status === LICENSE_STATUS.ACTIVE && !(isLicenseTier(tier) && isUpgrade({ from: license.tier, to: tier }))

export const canUpgrade = (license: License["select"] | undefined, tier: LicenseTier): license is UpgradableLicense =>
  license?.status === LICENSE_STATUS.ACTIVE &&
  Boolean(license.polarOrderId) &&
  Boolean(license.polarLicenseKeyId) &&
  isUpgrade({ from: license.tier, to: tier })

export const upgradeOrigin = (metadata: unknown): UpgradeOrigin | undefined => upgradeOriginSchema.safeParse(metadata).data

export const upgradeMetadata = ({ order, tier }: UpgradeOrigin): Record<string, string> => ({
  [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: order,
  [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_TIER]: tier,
})
