import type { models } from "@polar-sh/sdk/2026-10"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { polarDiscount } from "~/src/platform/testing/lib/polar"
import { present } from "~/src/platform/testing/lib/present"

import {
  NOW,
  ORGANIZATION_ID,
  PRODUCT_IDS,
  REGIONAL_DISCOUNTS,
  expectPreviewProblems,
  fetchMock,
  regionalDiscount,
  serve,
  verify,
} from "~/src/integrations/polar/__test__/fixtures/polar-organisation"
import { POLAR_DISCOUNT_METADATA } from "~/src/integrations/polar/polar.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { LICENSE_TEST_REGIONAL_BANDS } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { omit } from "~/src/lib/omit"

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(Date, "now").mockReturnValue(NOW)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const label = ({ id, name }: models.Discount): string => `The regional discount ${name} (${id})`

describe("verifyPolar on the regional discounts", () => {
  const [poorestBand] = LICENSE_TEST_REGIONAL_BANDS.toReversed()
  const poorest = present(poorestBand)

  it("ignores discounts that carry no regional countries", async () => {
    const launch = polarDiscount({
      organizationId: ORGANIZATION_ID,
      polarDiscount: { basisPoints: 1000, id: "launch", metadata: {}, name: "Launch", products: [] },
    })
    serve({ organisation: { discounts: [...REGIONAL_DISCOUNTS, launch] } })

    await expect(verify({ environment: ENVIRONMENT.PREVIEW })).resolves.toContain("the regional discounts")
  })

  it("reports a regional discount that takes a fixed amount off", async () => {
    const [first, ...others] = REGIONAL_DISCOUNTS
    const [band] = LICENSE_TEST_REGIONAL_BANDS
    const shared = omit({
      keys: ["basis_points"],
      object: polarDiscount({
        organizationId: ORGANIZATION_ID,
        polarDiscount: {
          basisPoints: 1,
          id: "fixed",
          metadata: {},
          name: "Fixed",
          products: [],
        },
      }),
    })
    const fixedOnly: models.DiscountFixedOnceForeverDuration = {
      ...shared,
      amount: 500,
      amounts: { usd: 500 },
      currency: "usd",
      metadata: present(first?.metadata),
      type: "fixed",
    }

    await expectPreviewProblems({
      organisation: { discounts: [fixedOnly, ...others] },
      problems: [
        `${label(fixedOnly)} takes a fixed amount off; a regional discount takes a percentage.`,
        `No regional discount takes 20% off for ${band.countries.join(", ")}, the PPP_TIERS band the licence checkout charges.`,
      ],
    })
  })

  it("reports a country code that is no ISO country and a country in two regional discounts", async () => {
    const typo = regionalDiscount({ basisPoints: 1000, countries: ["XX", "PL"] })
    const [, poland] = REGIONAL_DISCOUNTS

    await expectPreviewProblems({
      organisation: { discounts: [...REGIONAL_DISCOUNTS, typo] },
      problems: [
        `${label(typo)} lists XX in ${POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES}, which are not ISO 3166-1 alpha-2 country codes.`,
        `PL is in 2 regional discounts (${label(present(poland))}, ${label(typo)}); keep it in one.`,
      ],
    })
  })

  it("reports a regional discount that leaves out a tier, which would then show no regional price", async () => {
    const core = {
      id: PRODUCT_IDS[LICENSE_TIER.CORE],
      name: LICENSE_TIER.CORE,
      price: { amount: 24_900, currency: "usd" },
      recurringInterval: null,
    }
    const narrow = {
      ...regionalDiscount({ basisPoints: poorest.basisPoints, countries: poorest.countries }),
      products: polarDiscount({
        organizationId: ORGANIZATION_ID,
        polarDiscount: { basisPoints: 1, id: "core-only", metadata: {}, name: "Core only", products: [core] },
      }).products,
    }

    await expectPreviewProblems({
      organisation: { discounts: [...REGIONAL_DISCOUNTS.slice(0, -1), narrow] },
      problems: [
        `${label(narrow)} does not apply to ${PRODUCT_IDS[LICENSE_TIER.COMPLETE]}, ${PRODUCT_IDS[LICENSE_TIER.AGENCY]}, so that tier would show no regional price.`,
      ],
    })
  })

  it("reports a band the licence checkout charges that has no regional discount in Polar", async () => {
    await expectPreviewProblems({
      organisation: { discounts: REGIONAL_DISCOUNTS.slice(0, -1) },
      problems: [
        `No regional discount takes 50% off for ${poorest.countries.join(", ")}, the PPP_TIERS band the licence checkout charges.`,
      ],
    })
  })
})
