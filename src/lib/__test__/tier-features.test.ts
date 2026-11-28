import { expect, it } from "vite-plus/test"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { TIER_FEATURES } from "~/src/data/license"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import { tierFeatureStatuses } from "~/src/lib/tier-features"

it("groups a tier's features under available always, and under arriving only when one of them is", () => {
  for (const tier of LICENSE_TIERS) {
    const statuses: readonly string[] = TIER_FEATURES[tier].map(({ status }) => status)

    expect(tierFeatureStatuses(tier)).toStrictEqual([
      FEATURE_STATUS.AVAILABLE,
      ...(statuses.includes(FEATURE_STATUS.ARRIVING) ? [FEATURE_STATUS.ARRIVING] : []),
    ])
  }
})
