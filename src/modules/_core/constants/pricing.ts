import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { LICENSE } from "~/src/modules/license/license.constants"

const SUPPORT_PERK = {
  CALL: "call",
  PRIORITY: "priority",
} as const

const TIER_SUPPORT = {
  CALL_MINUTES: 60,
  RESPONSE_BUSINESS_DAYS: 1,
} as const

export const PRICING = {
  CONSULTING_HOURLY_RATE: 149,
  FEATURED_TIER: LICENSE.TIER.COMPLETE,
  SUPPORT_PERK,
  TIER_FEATURES: {
    [LICENSE.TIER.AGENCY]: [
      { id: "complete", status: FEATURE.STATUS.AVAILABLE },
      { id: "call", status: FEATURE.STATUS.AVAILABLE },
      { id: "clientProjects", status: CLI.GENERATION_VALUES.generation },
      { id: "seats", status: COURSE_PLATFORMS.teamSeatsAccess },
      { id: "discord", status: FEATURE.STATUS.ARRIVING },
      { id: "figma", status: FEATURE.STATUS.ARRIVING },
    ],
    [LICENSE.TIER.COMPLETE]: [
      { id: "core", status: FEATURE.STATUS.AVAILABLE },
      { id: "reactprojects", status: COURSE_PLATFORMS.reactprojectsAccess },
      { id: "angularprojects", status: COURSE_PLATFORMS.angularprojectsAccess },
      { id: "support", status: FEATURE.STATUS.AVAILABLE },
      { id: "courses", status: FEATURE.STATUS.ARRIVING },
    ],
    [LICENSE.TIER.CORE]: [
      { id: "cli", status: FEATURE.STATUS.AVAILABLE },
      { id: "updates", status: FEATURE.STATUS.AVAILABLE },
      { id: "source", status: CLI.GENERATION_VALUES.generation },
      { id: "providers", status: CLI.GENERATION_VALUES.generation },
      { id: "billing", status: CLI.BILLING_GENERATION },
      { id: "tests", status: CLI.GENERATION_VALUES.generation },
      { id: "projects", status: CLI.GENERATION_VALUES.generation },
    ],
  },
  TIER_PRICES: {
    [LICENSE.TIER.AGENCY]: 899,
    [LICENSE.TIER.COMPLETE]: 399,
    [LICENSE.TIER.CORE]: 249,
  },
  TIER_SUPPORT,
  TIER_SUPPORT_PERKS: {
    [LICENSE.TIER.AGENCY]: [SUPPORT_PERK.PRIORITY, SUPPORT_PERK.CALL],
    [LICENSE.TIER.COMPLETE]: [SUPPORT_PERK.PRIORITY],
    [LICENSE.TIER.CORE]: [],
  },
  TIER_SUPPORT_VALUES: {
    callMinutes: TIER_SUPPORT.CALL_MINUTES,
    supportResponseDays: TIER_SUPPORT.RESPONSE_BUSINESS_DAYS,
  },
  TRUST_ITEMS: ["merchant", "tax", "refund", "beta"],
} as const
