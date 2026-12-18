import { onTestFinished } from "vite-plus/test"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import {
  LICENSE_TEST_PRICES,
  LICENSE_TEST_REGIONAL_BANDS,
  TEST_REGIONAL_COUNTRY,
  testRegionalPrice,
} from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT, type TierPrices } from "~/src/modules/license/license.pricing"

const [, POLAND_BAND] = LICENSE_TEST_REGIONAL_BANDS

export const TEST_TIER_PRICES: TierPrices = {
  currency: DEFAULT_CURRENCY_CODE,
  tiers: Object.fromEntries(LICENSE_TIERS.map((tier) => [tier, { regular: LICENSE_TEST_PRICES[tier] }])),
}

export const TEST_REGIONAL_TIER_PRICES: TierPrices = {
  currency: DEFAULT_CURRENCY_CODE,
  region: { country: TEST_REGIONAL_COUNTRY, discount: POLAND_BAND.basisPoints / POLAR_BASIS_POINTS_PER_WHOLE },
  tiers: Object.fromEntries(
    LICENSE_TIERS.map((tier) => [
      tier,
      {
        regional: testRegionalPrice({ country: TEST_REGIONAL_COUNTRY, price: LICENSE_TEST_PRICES[tier] }),
        regular: LICENSE_TEST_PRICES[tier],
      },
    ]),
  ),
}

export const stampTierPrices = (prices: TierPrices = TEST_TIER_PRICES): void => {
  document.body.setAttribute(TIER_PRICE_SLOT.STAMP, JSON.stringify(prices))
  onTestFinished(() => {
    document.body.removeAttribute(TIER_PRICE_SLOT.STAMP)
  })
}
