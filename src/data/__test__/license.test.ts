import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { CLI_GENERATION } from "~/src/data/cli"
import { TIER_FEATURES } from "~/src/data/license"
import { ANGULARPROJECTS_ACCESS, BILLING_GENERATION, REACTPROJECTS_ACCESS, TEAM_SEATS_ACCESS } from "~/src/data/marketing"
import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

import pricing from "~/messages/en-US/components.custom.pricing.json"

const generatedBy = ({
  billing,
  generation,
}: {
  readonly billing: FeatureStatus
  readonly generation: FeatureStatus
}): Record<string, FeatureStatus> => ({
  billing,
  cli: FEATURE_STATUS.AVAILABLE,
  projects: generation,
  providers: generation,
  source: generation,
  tests: generation,
  updates: FEATURE_STATUS.AVAILABLE,
})

describe("licence tier data", () => {
  it("lists each tier's features once, with at least one available now and a label in English", () => {
    for (const tier of LICENSE_TIERS) {
      const features: readonly { readonly id: string; readonly status: string }[] = TIER_FEATURES[tier]
      const labels: Readonly<Record<string, string>> = pricing.tiers[tier].features

      expect(new Set(features.map(({ id }) => id)).size).toBe(features.length)
      expect(features.map(({ status }) => status)).toContain(FEATURE_STATUS.AVAILABLE)
      expect(Object.keys(labels).toSorted(codeUnitOrder)).toStrictEqual(features.map(({ id }) => id).toSorted(codeUnitOrder))
    }
  })

  it("takes the status of the Core features that project generation delivers from the CLI's generation status, and billing from the billing the templates generate", () => {
    const statuses = Object.fromEntries(TIER_FEATURES[LICENSE_TIER.CORE].map(({ id, status }) => [id, status]))

    expect(statuses).toStrictEqual(generatedBy({ billing: BILLING_GENERATION, generation: CLI_GENERATION }))
  })

  it("takes the status of Complete's course platform access from each platform's own access status", () => {
    const statuses = Object.fromEntries(TIER_FEATURES[LICENSE_TIER.COMPLETE].map(({ id, status }) => [id, status]))

    expect(statuses).toMatchObject({ angularprojects: ANGULARPROJECTS_ACCESS, reactprojects: REACTPROJECTS_ACCESS })
  })

  it("takes the status of Agency's team seats from the one status the FAQ reads", () => {
    const statuses = Object.fromEntries(TIER_FEATURES[LICENSE_TIER.AGENCY].map(({ id, status }) => [id, status]))

    expect(statuses).toMatchObject({ seats: TEAM_SEATS_ACCESS })
  })
})
