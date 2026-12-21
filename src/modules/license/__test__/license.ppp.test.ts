import { describe, expect, it } from "vite-plus/test"

import { revokePolarScope, seedPolarCatalogue } from "~/src/platform/testing/mocks/polar"
import { polarProductOf } from "~/src/platform/testing/mocks/polar-products"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"
import type { PriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { buyerTierAmount, buyerTierPrice, regionalAmount, tierPricesFor } from "~/src/modules/license/license.ppp"
import { PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { TIER_PRICES } from "~/src/data/license"

const headers = (fields: Readonly<Record<string, string>>): Headers => new Headers(fields)

describe("the price a buyer pays for a tier", () => {
  it.each(LICENSE_TIERS)("charges the full %s price where no regional price applies", (tier) => {
    expect(buyerTierPrice({ headers: headers({}), tier })).toBe(TIER_PRICES[tier])
    expect(buyerTierPrice({ headers: headers({ [COUNTRY_HEADER]: "US" }), tier })).toBe(TIER_PRICES[tier])
  })

  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price in whole dollars, rounded down", ({ country, prices }) => {
    const fromCountry = headers({ [COUNTRY_HEADER]: country })

    expect(LICENSE_TIERS.map((tier) => buyerTierPrice({ headers: fromCountry, tier }))).toStrictEqual(prices)
  })

  it("charges the full price to a buyer who turned regional pricing off", () => {
    expect(
      buyerTierPrice({ headers: headers({ [COUNTRY_HEADER]: "IN", Cookie: `${PPP_COOKIE}=${PPP_DECLINED}` }), tier: LICENSE_TIER.CORE }),
    ).toBe(TIER_PRICES[LICENSE_TIER.CORE])
  })
})

describe("the tier prices read from Polar", () => {
  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price of the Polar price in whole dollars, rounded down", async ({ country, prices }) => {
    const fromCountry = headers({ [COUNTRY_HEADER]: country })

    await expect(Promise.all(LICENSE_TIERS.map((tier) => buyerTierAmount({ headers: fromCountry, tier })))).resolves.toStrictEqual(
      prices.map((price) => toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY_CODE })),
    )
  })

  it.each(LICENSE_TIERS)(
    "charges the full %s price from Polar where no regional price applies or the buyer turned it off",
    async (tier) => {
      const full = toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY_CODE })

      await expect(buyerTierAmount({ headers: headers({}), tier })).resolves.toBe(full)
      await expect(buyerTierAmount({ headers: headers({ [COUNTRY_HEADER]: "US" }), tier })).resolves.toBe(full)
      await expect(
        buyerTierAmount({ headers: headers({ [COUNTRY_HEADER]: "IN", Cookie: `${PPP_COOKIE}=${PPP_DECLINED}` }), tier }),
      ).resolves.toBe(full)
    },
  )

  it("refuses to price a tier whose product Polar does not hold", async () => {
    seedPolarCatalogue({
      licenseKeyBenefits: [],
      products: [{ ...polarProductOf(POLAR_PRODUCT_IDS[LICENSE_TIER.CORE]), isArchived: true }],
    })

    await expect(buyerTierAmount({ headers: headers({}), tier: LICENSE_TIER.CORE })).rejects.toThrow(
      "The Polar price snapshot holds no price for the core product (POLAR_PRODUCT_IDS.core).",
    )
  })

  it("refuses to price a tier when no snapshot is stored and Polar refuses", async () => {
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(buyerTierAmount({ headers: headers({}), tier: LICENSE_TIER.CORE })).rejects.toThrow("insufficient_scope")
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("names the region and its discount only for a buyer a regional discount covers", () => {
    const snapshot = {
      products: [{ amount: 24_900, currency: "USD", id: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] }],
      regionalDiscounts: [{ basisPoints: 3000, countries: ["PL"], productIds: [] }],
    } as const satisfies PriceSnapshot

    expect(tierPricesFor({ country: "PL", snapshot })).toStrictEqual({
      currency: "USD",
      region: { country: "PL", discount: 0.3 },
      tiers: { [LICENSE_TIER.CORE]: { regional: 174, regular: 249 } },
    })
    expect(tierPricesFor({ country: "US", snapshot })).toStrictEqual({ currency: "USD", tiers: { [LICENSE_TIER.CORE]: { regular: 249 } } })
    expect(tierPricesFor({ country: undefined, snapshot })).toStrictEqual({
      currency: "USD",
      tiers: { [LICENSE_TIER.CORE]: { regular: 249 } },
    })
    expect(tierPricesFor({ country: "PL", snapshot: { products: [], regionalDiscounts: [] } })).toBeUndefined()
  })

  it.each([
    { basisPoints: 2000, expected: 199, regular: 249 },
    { basisPoints: 3000, expected: 279, regular: 399 },
    { basisPoints: 5000, expected: 449, regular: 899 },
  ])("takes $basisPoints basis points off $regular and rounds down to $expected", ({ basisPoints, expected, regular }) => {
    expect(regionalAmount({ basisPoints, regular })).toBe(expected)
  })
})
