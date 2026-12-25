import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { seedPolarCatalogue } from "~/src/platform/testing/mocks/polar"
import { polarProductOf } from "~/src/platform/testing/mocks/polar-products"

import { readOrFetchPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { buyerTierAmount, buyerTierPrice } from "~/src/modules/license/license.buyer"
import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { TIER_PRICES } from "~/src/data/license"

const receive = (headers: Readonly<Record<string, string>>): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(TEST_APP_URL, { headers }))
}

describe("the price a buyer pays for a tier", () => {
  it.each(LICENSE_TIERS)("charges the full %s price where no regional price applies", (tier) => {
    expect(buyerTierPrice(tier)).toBe(TIER_PRICES[tier])

    receive({ [COUNTRY_HEADER]: "US" })

    expect(buyerTierPrice(tier)).toBe(TIER_PRICES[tier])
  })

  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price in whole dollars, rounded down", ({ country, prices }) => {
    receive({ [COUNTRY_HEADER]: country })

    expect(LICENSE_TIERS.map((tier) => buyerTierPrice(tier))).toStrictEqual(prices)
  })

  it("charges the full price to a buyer who turned regional pricing off", () => {
    receive({ [COUNTRY_HEADER]: "IN", Cookie: `${PPP_COOKIE}=${PPP_DECLINED}` })

    expect(buyerTierPrice(LICENSE_TIER.CORE)).toBe(TIER_PRICES[LICENSE_TIER.CORE])
  })
})

describe("the tier prices read from Polar", () => {
  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price of the Polar price in whole dollars, rounded down", async ({ country, prices }) => {
    receive({ [COUNTRY_HEADER]: country })
    const snapshot = await readOrFetchPriceSnapshot()

    expect(LICENSE_TIERS.map((tier) => buyerTierAmount({ snapshot, tier }))).toStrictEqual(
      prices.map((price) => toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY_CODE })),
    )
  })

  it.each(LICENSE_TIERS)(
    "charges the full %s price from Polar where no regional price applies or the buyer turned it off",
    async (tier) => {
      const full = toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY_CODE })
      const snapshot = await readOrFetchPriceSnapshot()

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)

      receive({ [COUNTRY_HEADER]: "US" })

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)

      receive({ [COUNTRY_HEADER]: "IN", Cookie: `${PPP_COOKIE}=${PPP_DECLINED}` })

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)
    },
  )

  it("refuses to price a tier whose product Polar does not hold", async () => {
    seedPolarCatalogue({
      licenseKeyBenefits: [],
      products: [{ ...polarProductOf(POLAR_PRODUCT_IDS[LICENSE_TIER.CORE]), isArchived: true }],
    })

    const snapshot = await readOrFetchPriceSnapshot()

    expect(() => buyerTierAmount({ snapshot, tier: LICENSE_TIER.CORE })).toThrow(
      "The Polar price snapshot holds no price for the core product (POLAR_PRODUCT_IDS.core).",
    )
  })
})
