import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import type { PriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { type LicenseTier, PPP_COOKIE, PPP_DECLINED, PPP_PERCENT } from "~/src/modules/license/license.constants"
import { tierAmount } from "~/src/modules/license/license.ppp"
import { pppMultiplierKey, regionalPrice } from "~/src/modules/license/license.pricing"

import { TIER_PRICES } from "~/src/data/license"

import { readCookie } from "~/src/lib/http/cookie"

const hasDeclined = (): boolean => readCookie({ header: getRequest().headers.get("Cookie"), name: PPP_COOKIE }) === PPP_DECLINED

const buyerMultiplierKey = (): number => {
  if (hasDeclined()) {
    return PPP_PERCENT
  }

  return pppMultiplierKey(requestCountry(getRequest().headers))
}

export const buyerTierPrice = (tier: LicenseTier): number =>
  regionalPrice({ amount: TIER_PRICES[tier], multiplierKey: buyerMultiplierKey() })

export const buyerTierAmount = ({ snapshot, tier }: { readonly snapshot: PriceSnapshot; readonly tier: LicenseTier }): number => {
  const amount = tierAmount({ buyer: { country: requestCountry(getRequest().headers), regional: !hasDeclined() }, snapshot, tier })

  if (amount) {
    return toMinorUnits({ amount: amount.offer?.price ?? amount.regular, currency: amount.currency })
  }

  throw new Error(`The Polar price snapshot holds no price for the ${tier} product (POLAR_PRODUCT_IDS.${tier}).`)
}
