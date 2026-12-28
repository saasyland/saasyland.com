import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Testing } from "~/src/modules/_core/types/testing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE } from "~/src/modules/license/license.constants"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }

export const LICENSE_TEST_PRICES = {
  [LICENSE.TIER.AGENCY]: 899,
  [LICENSE.TIER.COMPLETE]: 399,
  [LICENSE.TIER.CORE]: 249,
} as const satisfies Record<(typeof LICENSE.TIERS)[number], number>

export const LICENSE_TEST_REGIONAL_BANDS = [
  { basisPoints: 2000, countries: ["CY", "EE", "GR", "KR", "LT", "LV", "PT", "TW"] },
  { basisPoints: 3000, countries: ["BG", "BR", "CL", "CZ", "HU", "MX", "MY", "PL", "RO", "SK", "ZA"] },
  { basisPoints: 4000, countries: ["CO", "ID", "IN", "PE", "PH", "TH", "TR", "VN"] },
  { basisPoints: 5000, countries: ["BD", "EG", "KE", "MA", "NG", "PK", "UA"] },
] as const

export const TEST_REGIONAL_COUNTRY = "PL"

export const testRegionalPrice = ({ country, price }: { readonly country: string; readonly price: number }): number => {
  const basisPoints = LICENSE_TEST_REGIONAL_BANDS.find(({ countries }) => new Set<string>(countries).has(country))?.basisPoints ?? 0

  return Math.floor((price * (POLAR.BASIS_POINTS.PER_WHOLE - basisPoints)) / POLAR.BASIS_POINTS.PER_WHOLE)
}

export const licensePolarProduct = ({
  id,
  tier,
}: {
  readonly id: string
  readonly tier: (typeof LICENSE.TIERS)[number]
}): Testing["polarProduct"] => ({
  id,
  name: pricingMessages.tiers[tier].name,
  price: { amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY.CODE }), currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
  requiredCheckboxes: [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT],
})

export const listPrice = (tier: (typeof LICENSE.TIERS)[number]): number =>
  toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY.CODE })

export const regionalPrice = ({ country, tier }: { readonly country: string; readonly tier: (typeof LICENSE.TIERS)[number] }): number =>
  toMinorUnits({ amount: testRegionalPrice({ country, price: LICENSE_TEST_PRICES[tier] }), currency: DEFAULT_CURRENCY.CODE })
