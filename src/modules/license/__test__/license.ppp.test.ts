import { describe, expect, it } from "vite-plus/test"

import type { PriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { regionalAmount, tierPricesFor } from "~/src/modules/license/license.ppp"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

describe("the tier prices of a country", () => {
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
