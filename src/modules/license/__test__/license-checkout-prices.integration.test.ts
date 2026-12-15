import { describe, expect, it } from "vite-plus/test"

import { setPolarProductPrice } from "~/src/platform/testing/mocks/polar"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"

import { toMinorUnits } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { refreshPriceSnapshot } from "~/src/lib/polar-prices"

const PRICE_RISE = 50
const REGIONAL_COUNTRY = "IN"

describe("the price a new licence's checkout charges", () => {
  it("charges the price Polar holds once it changed there, at full price with discount codes and in a region without", async () => {
    const buyer = await signUpAndVerify()
    const price = LICENSE_TEST_PRICES[LICENSE_TIER.CORE] + PRICE_RISE
    const changed = toMinorUnits(price, DEFAULT_CURRENCY_CODE)
    setPolarProductPrice(POLAR_PRODUCT_IDS[LICENSE_TIER.CORE], changed)
    await refreshPriceSnapshot()

    const full = await startCheckout(buyer, { tier: LICENSE_TIER.CORE })
    const regional = await startCheckout(buyer, { country: REGIONAL_COUNTRY, tier: LICENSE_TIER.CORE })

    const regionalPrice = testRegionalPrice(price, REGIONAL_COUNTRY)
    expect(full).toMatchObject({ allow_discount_codes: true, net_amount: changed })
    expect(regional).toMatchObject({ allow_discount_codes: false, net_amount: toMinorUnits(regionalPrice, DEFAULT_CURRENCY_CODE) })
  })
})
