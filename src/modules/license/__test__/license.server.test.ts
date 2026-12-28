import { env } from "cloudflare:workers"

import { describe, expect, it } from "vite-plus/test"

import type { Polar } from "~/src/integrations/polar/polar.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS, licenseTierForProduct, regionalAmount, tierPricesFor } from "~/src/modules/license/license.server"

describe(licenseTierForProduct, () => {
  it("maps each configured product to its tier", () => {
    expect(licenseTierForProduct(env.POLAR_PRODUCT_ID_CORE)).toBe(LICENSE.TIER.CORE)
    expect(licenseTierForProduct(env.POLAR_PRODUCT_ID_COMPLETE)).toBe(LICENSE.TIER.COMPLETE)
    expect(licenseTierForProduct(env.POLAR_PRODUCT_ID_AGENCY)).toBe(LICENSE.TIER.AGENCY)
  })

  it("refuses a product this app does not sell", () => {
    expect(licenseTierForProduct("00000000-0000-4000-8000-00000000ffff")).toBeUndefined()
  })
})

describe("the tier prices of a country", () => {
  it("names the region and its discount only for a buyer a regional discount covers", () => {
    const snapshot = {
      products: [{ amount: 24_900, currency: DEFAULT_CURRENCY.CODE, id: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] }],
      regionalDiscounts: [{ basisPoints: 3000, countries: ["PL"], productIds: [] }],
    } as const satisfies Polar["priceSnapshot"]

    expect(tierPricesFor({ country: "PL", snapshot })).toStrictEqual({
      currency: DEFAULT_CURRENCY.CODE,
      region: { country: "PL", discount: 0.3 },
      tiers: { [LICENSE.TIER.CORE]: { regional: 174, regular: 249 } },
    })
    expect(tierPricesFor({ country: "US", snapshot })).toStrictEqual({
      currency: DEFAULT_CURRENCY.CODE,
      tiers: { [LICENSE.TIER.CORE]: { regular: 249 } },
    })
    expect(tierPricesFor({ country: undefined, snapshot })).toStrictEqual({
      currency: DEFAULT_CURRENCY.CODE,
      tiers: { [LICENSE.TIER.CORE]: { regular: 249 } },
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
