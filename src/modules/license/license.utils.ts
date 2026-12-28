import { CLI } from "~/src/modules/_core/constants/cli"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

const TIER_SET = new Set<string>(LICENSE.TIERS)

export const isLicenseTier = (value: string | undefined): value is License["select"]["tier"] => TIER_SET.has(value ?? "")

export const isUpgrade = ({ from, to }: { readonly from: License["select"]["tier"]; readonly to: License["select"]["tier"] }): boolean =>
  LICENSE.TIERS.indexOf(to) > LICENSE.TIERS.indexOf(from)

export const higherTiers = (tier: License["select"]["tier"]): readonly License["select"]["tier"][] =>
  LICENSE.TIERS.filter((candidate) => isUpgrade({ from: tier, to: candidate }))

export const lowerTiers = (tier: License["select"]["tier"]): License["select"]["tier"][] =>
  LICENSE.TIERS.filter((candidate) => isUpgrade({ from: candidate, to: tier }))

export const hasReachedTier = <Licence extends Pick<License["select"], "status" | "tier">>(
  license: Licence | undefined,
  tier: License["select"]["tier"] | undefined,
): license is Licence => license?.status === LICENSE.STATUS.ACTIVE && !(isLicenseTier(tier) && isUpgrade({ from: license.tier, to: tier }))

export const canUpgrade = (license: License["select"] | undefined, tier: License["select"]["tier"]): license is License["upgradable"] =>
  license?.status === LICENSE.STATUS.ACTIVE &&
  Boolean(license.polarOrderId) &&
  Boolean(license.polarLicenseKeyId) &&
  isUpgrade({ from: license.tier, to: tier })

export const upgradeMetadata = ({ order, tier }: License["upgradeOrigin"]): Record<string, string> => ({
  [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: order,
  [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_TIER]: tier,
})

export const hasIssuedKey = <Licence extends Pick<License["select"], "polarLicenseKeyId" | "status">>(
  license?: Licence,
): license is Licence & { readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]> } =>
  license?.status === LICENSE.STATUS.ACTIVE && Boolean(license.polarLicenseKeyId)

export const licenseSummaryStatus = (license: Pick<License["select"], "polarLicenseKeyId" | "status">): License["summaryStatus"] => {
  if (license.status === LICENSE.STATUS.ACTIVE) {
    return hasIssuedKey(license) ? LICENSE.STATUS.ACTIVE : LICENSE.KEY.PENDING
  }

  return license.status
}

const [ACTIVATE_LINE, INIT_LINE] = CLI.SETUP_LINES

export const quickStartStep = (license: Pick<License["select"], "activatedAt" | "deliveredAt">) => {
  if (license.activatedAt) {
    return { line: INIT_LINE, step: license.deliveredAt ? CLI.QUICK_START_STEP.ANOTHER : CLI.QUICK_START_STEP.INIT }
  }

  return { line: ACTIVATE_LINE, step: CLI.QUICK_START_STEP.ACTIVATE }
}

export const maskLicenseKey = (key: string): string => key.replaceAll(LICENSE.KEY.MASK_CHARACTER, LICENSE.KEY.MASK)
