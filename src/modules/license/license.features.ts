import type { LicenseTier } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { FEATURE_STATUS, FEATURE_STATUSES, type FeatureStatus } from "~/src/data/navigation.constants"

export const tierFeaturesWith = ({
  status,
  tier,
}: {
  readonly status: FeatureStatus
  readonly tier: LicenseTier
}): readonly { readonly id: string }[] => {
  const features: readonly { readonly id: string; readonly status: FeatureStatus }[] = TIER_FEATURES[tier]

  return features.filter((feature) => feature.status === status)
}

export const tierFeatureStatuses = (tier: LicenseTier): readonly FeatureStatus[] =>
  FEATURE_STATUSES.filter((status) => status === FEATURE_STATUS.AVAILABLE || tierFeaturesWith({ status, tier }).length > 0)
