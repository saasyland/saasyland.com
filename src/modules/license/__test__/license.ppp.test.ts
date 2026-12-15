import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { revokePolarScope } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { toMinorUnits } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { buyerTierAmount, tierPricesFor } from "~/src/modules/license/license.ppp"
import { PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import type { PriceSnapshot } from "~/src/lib/polar-prices"

afterEach(() => {
  vi.restoreAllMocks()
})

const headers = (fields: Readonly<Record<string, string>>): Headers => new Headers(fields)

describe("the tier prices read from Polar", () => {
  it.each([
    { country: "PT", prices: { [LICENSE_TIER.AGENCY]: 719, [LICENSE_TIER.COMPLETE]: 319, [LICENSE_TIER.CORE]: 199 } },
    { country: "pl", prices: { [LICENSE_TIER.AGENCY]: 629, [LICENSE_TIER.COMPLETE]: 279, [LICENSE_TIER.CORE]: 174 } },
    { country: "IN", prices: { [LICENSE_TIER.AGENCY]: 539, [LICENSE_TIER.COMPLETE]: 239, [LICENSE_TIER.CORE]: 149 } },
    { country: "UA", prices: { [LICENSE_TIER.AGENCY]: 449, [LICENSE_TIER.COMPLETE]: 199, [LICENSE_TIER.CORE]: 124 } },
  ])("charges a buyer from $country the regional price of the Polar price in whole dollars, rounded down", async ({ country, prices }) => {
    const fromCountry = headers({ [COUNTRY_HEADER]: country })

    expect(await Promise.all(LICENSE_TIERS.map((tier) => buyerTierAmount(fromCountry, tier)))).toStrictEqual(
      LICENSE_TIERS.map((tier) => ({
        amount: toMinorUnits(prices[tier], DEFAULT_CURRENCY_CODE),
        regular: toMinorUnits(LICENSE_TEST_PRICES[tier], DEFAULT_CURRENCY_CODE),
      })),
    )
  })

  it.each(LICENSE_TIERS)(
    "charges the full %s price from Polar where no regional price applies or the buyer turned it off",
    async (tier) => {
      const full = toMinorUnits(LICENSE_TEST_PRICES[tier], DEFAULT_CURRENCY_CODE)
      const fullPrice = { amount: full, regular: full }

      expect(await buyerTierAmount(headers({}), tier)).toStrictEqual(fullPrice)
      expect(await buyerTierAmount(headers({ [COUNTRY_HEADER]: "US" }), tier)).toStrictEqual(fullPrice)
      expect(await buyerTierAmount(headers({ [COUNTRY_HEADER]: "IN", Cookie: `${PPP_COOKIE}=${PPP_DECLINED}` }), tier)).toStrictEqual(
        fullPrice,
      )
    },
  )

  it("refuses to price a tier whose product Polar does not hold", async () => {
    const report = vi.spyOn(console, "error").mockImplementation(() => {})
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(buyerTierAmount(headers({}), LICENSE_TIER.CORE)).rejects.toThrow(
      "The Polar price snapshot holds no price for the core product (POLAR_PRODUCT_IDS.core).",
    )
    expect(report).toHaveBeenCalledOnce()
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("names the region and its discount only for a buyer a regional discount covers", () => {
    const snapshot = {
      products: [{ amount: 24_900, currency: "USD", id: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] }],
      regionalDiscounts: [{ basisPoints: 3000, countries: ["PL"], productIds: [] }],
    } as const satisfies PriceSnapshot

    expect(tierPricesFor(snapshot, "PL")).toStrictEqual({
      currency: "USD",
      region: { country: "PL", discount: 0.3 },
      tiers: { [LICENSE_TIER.CORE]: { regional: 174, regular: 249 } },
    })
    expect(tierPricesFor(snapshot, "US")).toStrictEqual({ currency: "USD", tiers: { [LICENSE_TIER.CORE]: { regular: 249 } } })
    expect(tierPricesFor(snapshot, undefined)).toStrictEqual({ currency: "USD", tiers: { [LICENSE_TIER.CORE]: { regular: 249 } } })
    expect(tierPricesFor({ products: [], regionalDiscounts: [] }, "PL")).toBeUndefined()
  })
})
