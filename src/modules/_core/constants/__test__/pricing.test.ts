import { NONE } from "@saasyland/stack"
import { describe, expect, it, vi } from "vite-plus/test"

import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import pricing from "~/messages/en-US/components.custom.pricing.json"

vi.mock(import("@saasyland/stack/cli"), async (importOriginal) => {
  const cli = await importOriginal()
  Object.assign(cli.TEMPLATE_SUPPORT.choices, { billing: [NONE] })

  return cli
})

vi.mock(import("~/src/modules/_core/constants/cli"), async (importOriginal) => {
  const { CLI } = await importOriginal()

  return { CLI: Object.assign(CLI, { GENERATION_VALUES: { ...CLI.GENERATION_VALUES, generation: FEATURE.STATUS.PLANNED } }) }
})

const statusesOf = (tier: (typeof LICENSE.TIERS)[number]) =>
  Object.fromEntries(PRICING.TIER_FEATURES[tier].map(({ id, status }) => [id, status]))

describe("licence tier data", () => {
  it.each(LICENSE.TIERS)("lists each feature of the %s tier once, with at least one available now and a label in English", (tier) => {
    const features = Object.keys(statusesOf(tier))

    expect(features).toHaveLength(PRICING.TIER_FEATURES[tier].length)
    expect(Object.values(statusesOf(tier))).toContain(FEATURE.STATUS.AVAILABLE)
    expect(Object.keys(pricing.tiers[tier].features).toSorted(codeUnitOrder)).toStrictEqual(features.toSorted(codeUnitOrder))
  })

  it("takes the status of the Core features from the CLI's generation, and keeps billing arriving while no template has it", () => {
    expect(statusesOf(LICENSE.TIER.CORE)).toStrictEqual({
      billing: FEATURE.STATUS.ARRIVING,
      cli: FEATURE.STATUS.AVAILABLE,
      projects: FEATURE.STATUS.PLANNED,
      providers: FEATURE.STATUS.PLANNED,
      source: FEATURE.STATUS.PLANNED,
      tests: FEATURE.STATUS.PLANNED,
      updates: FEATURE.STATUS.AVAILABLE,
    })
  })

  it("takes the status of Complete's course platform access from each platform's own access status", () => {
    expect(statusesOf(LICENSE.TIER.COMPLETE)).toMatchObject({
      angularprojects: COURSE_PLATFORMS.angularprojectsAccess,
      reactprojects: COURSE_PLATFORMS.reactprojectsAccess,
    })
  })

  it("takes the status of Agency's team seats from the one status the FAQ reads", () => {
    expect(statusesOf(LICENSE.TIER.AGENCY)).toMatchObject({ seats: COURSE_PLATFORMS.teamSeatsAccess })
  })
})
