import { LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"

import { CLI_GENERATION } from "~/src/data/cli"
import { ANGULARPROJECTS_ACCESS, BILLING_GENERATION, REACTPROJECTS_ACCESS, TEAM_SEATS_ACCESS } from "~/src/data/marketing"
import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

export const FEATURED_TIER = LICENSE_TIER.COMPLETE

export const TIER_PRICES = {
  [LICENSE_TIER.AGENCY]: 899,
  [LICENSE_TIER.COMPLETE]: 399,
  [LICENSE_TIER.CORE]: 249,
} as const satisfies Record<LicenseTier, number>

export const TIER_FEATURES = {
  [LICENSE_TIER.AGENCY]: [
    { id: "complete", status: FEATURE_STATUS.AVAILABLE },
    { id: "call", status: FEATURE_STATUS.AVAILABLE },
    { id: "clientProjects", status: CLI_GENERATION },
    { id: "seats", status: TEAM_SEATS_ACCESS },
    { id: "discord", status: FEATURE_STATUS.ARRIVING },
    { id: "figma", status: FEATURE_STATUS.ARRIVING },
  ],
  [LICENSE_TIER.COMPLETE]: [
    { id: "core", status: FEATURE_STATUS.AVAILABLE },
    { id: "reactprojects", status: REACTPROJECTS_ACCESS },
    { id: "angularprojects", status: ANGULARPROJECTS_ACCESS },
    { id: "support", status: FEATURE_STATUS.AVAILABLE },
    { id: "course", status: FEATURE_STATUS.ARRIVING },
    { id: "walkthrough", status: FEATURE_STATUS.ARRIVING },
  ],
  [LICENSE_TIER.CORE]: [
    { id: "cli", status: FEATURE_STATUS.AVAILABLE },
    { id: "updates", status: FEATURE_STATUS.AVAILABLE },
    { id: "source", status: CLI_GENERATION },
    { id: "providers", status: CLI_GENERATION },
    { id: "billing", status: BILLING_GENERATION },
    { id: "tests", status: CLI_GENERATION },
    { id: "projects", status: CLI_GENERATION },
  ],
} as const satisfies Record<LicenseTier, readonly { readonly id: string; readonly status: FeatureStatus }[]>

export const TIER_SUPPORT = {
  CALL_MINUTES: 60,
  RESPONSE_BUSINESS_DAYS: 1,
} as const

export const SUPPORT_PERK = {
  CALL: "call",
  PRIORITY: "priority",
} as const

export type SupportPerk = (typeof SUPPORT_PERK)[keyof typeof SUPPORT_PERK]

export const TIER_SUPPORT_PERKS = {
  [LICENSE_TIER.AGENCY]: [SUPPORT_PERK.PRIORITY, SUPPORT_PERK.CALL],
  [LICENSE_TIER.COMPLETE]: [SUPPORT_PERK.PRIORITY],
  [LICENSE_TIER.CORE]: [],
} as const satisfies Record<LicenseTier, readonly SupportPerk[]>

export const TIER_SUPPORT_VALUES = {
  callMinutes: TIER_SUPPORT.CALL_MINUTES,
  supportResponseDays: TIER_SUPPORT.RESPONSE_BUSINESS_DAYS,
} as const

export const PURCHASE_STEP = {
  ACCOUNT: 1,
  PAYMENT: 2,
} as const

export const PURCHASE_STEP_COUNT = Object.keys(PURCHASE_STEP).length

export const USER_LICENSE_DETAILS = [
  "tier",
  "status",
  "machineLimit",
  "purchasedAt",
  "withdrawalConsent",
  "firstActivation",
  "firstDownload",
  "firstLesson",
] as const

export const LICENSE_OFFER_ID = "license-offer"

export const LICENSE_SETUP_ID = "license-setup"

export const LICENSE_MACHINE_COLUMN_SIZES = {
  activated: 220,
  machine: 240,
  platform: 200,
} as const

export const PRICING_TRUST_ITEMS = ["merchant", "tax", "refund", "beta"] as const

export const LICENSE_PAGE_GRID_CLASS = "grid items-start gap-6 lg:grid-cols-3"
