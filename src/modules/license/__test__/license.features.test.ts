import { expect, it } from "vite-plus/test"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { tierFeatureStatuses } from "~/src/modules/license/license.features"

import { TIER_FEATURES } from "~/src/data/license"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

it("groups a tier's features under available always, and under arriving only when one of them is", () => {
  for (const tier of LICENSE_TIERS) {
    const statuses = TIER_FEATURES[tier].map(({ status }) => status)

    expect(tierFeatureStatuses(tier)).toStrictEqual([
      FEATURE_STATUS.AVAILABLE,
      ...new Set(statuses.filter((status) => status === FEATURE_STATUS.ARRIVING)),
    ])
  }
})
