import { onTestFinished } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import {
  LICENSE_TEST_PRICES,
  LICENSE_TEST_REGIONAL_BANDS,
  TEST_REGIONAL_COUNTRY,
  testRegionalPrice,
} from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

const [, POLAND_BAND] = LICENSE_TEST_REGIONAL_BANDS

export const TEST_TIER_PRICES: License["tierPrices"] = {
  currency: DEFAULT_CURRENCY.CODE,
  tiers: Object.fromEntries(LICENSE.TIERS.map((tier) => [tier, { regular: LICENSE_TEST_PRICES[tier] }])),
}

export const TEST_REGIONAL_TIER_PRICES: License["tierPrices"] = {
  currency: DEFAULT_CURRENCY.CODE,
  region: { country: TEST_REGIONAL_COUNTRY, discount: POLAND_BAND.basisPoints / POLAR.BASIS_POINTS.PER_WHOLE },
  tiers: Object.fromEntries(
    LICENSE.TIERS.map((tier) => [
      tier,
      {
        regional: testRegionalPrice({ country: TEST_REGIONAL_COUNTRY, price: LICENSE_TEST_PRICES[tier] }),
        regular: LICENSE_TEST_PRICES[tier],
      },
    ]),
  ),
}

export const stampTierPrices = (prices: License["tierPrices"] = TEST_TIER_PRICES): void => {
  document.body.setAttribute(LICENSE.TIER_PRICE_SLOT.STAMP, JSON.stringify(prices))
  onTestFinished(() => {
    document.body.removeAttribute(LICENSE.TIER_PRICE_SLOT.STAMP)
  })
}
