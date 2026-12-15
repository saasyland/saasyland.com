import type { LicenseTier } from "~/src/modules/license/license.constants"

import { TIER_FEATURES, TIER_SUPPORT_VALUES } from "~/src/data/license"
import { COURSE_PLATFORM_VALUES } from "~/src/data/marketing"
import { FEATURE_STATUS, FEATURE_STATUSES, type FeatureStatus } from "~/src/data/navigation.constants"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

export const TIER_FEATURE_VALUES = {
  coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
  publishedCourses: REPOSITORY_FACTS.publishedCourses,
  ...COURSE_PLATFORM_VALUES,
  ...TIER_SUPPORT_VALUES,
}

export const tierFeaturesWith = (tier: LicenseTier, status: FeatureStatus): readonly { readonly id: string }[] => {
  const features: readonly { readonly id: string; readonly status: FeatureStatus }[] = TIER_FEATURES[tier]

  return features.filter((feature) => feature.status === status)
}

export const tierFeatureStatuses = (tier: LicenseTier): readonly FeatureStatus[] =>
  FEATURE_STATUSES.filter((status) => status === FEATURE_STATUS.AVAILABLE || tierFeaturesWith(tier, status).length > 0)
