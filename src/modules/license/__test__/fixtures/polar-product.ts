import type { PolarProduct } from "~/src/platform/testing/lib/polar"

import { POLAR_BASIS_POINTS_PER_WHOLE } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_CHECKOUT_FIELD, LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }

export const LICENSE_TEST_PRICES = {
  [LICENSE_TIER.AGENCY]: 899,
  [LICENSE_TIER.COMPLETE]: 399,
  [LICENSE_TIER.CORE]: 249,
} as const satisfies Record<LicenseTier, number>

export const LICENSE_TEST_REGIONAL_BANDS = [
  { basisPoints: 2000, countries: ["CY", "EE", "GR", "KR", "LT", "LV", "PT", "TW"] },
  { basisPoints: 3000, countries: ["BG", "BR", "CL", "CZ", "HU", "MX", "MY", "PL", "RO", "SK", "ZA"] },
  { basisPoints: 4000, countries: ["CO", "ID", "IN", "PE", "PH", "TH", "TR", "VN"] },
  { basisPoints: 5000, countries: ["BD", "EG", "KE", "MA", "NG", "PK", "UA"] },
] as const

export const TEST_REGIONAL_COUNTRY = "PL"

export const testRegionalPrice = ({ country, price }: { readonly country: string; readonly price: number }): number => {
  const basisPoints = LICENSE_TEST_REGIONAL_BANDS.find(({ countries }) => countries.some((code) => code === country))?.basisPoints ?? 0

  return Math.floor((price * (POLAR_BASIS_POINTS_PER_WHOLE - basisPoints)) / POLAR_BASIS_POINTS_PER_WHOLE)
}

export const licensePolarProduct = ({ id, tier }: { readonly id: string; readonly tier: LicenseTier }): PolarProduct => ({
  id,
  name: pricingMessages.tiers[tier].name,
  price: { amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY_CODE }), currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: null,
  requiredCheckboxes: [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT],
})

export const listPrice = (tier: LicenseTier): number => toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY_CODE })

export const regionalPrice = ({ country, tier }: { readonly country: string; readonly tier: LicenseTier }): number =>
  toMinorUnits({ amount: testRegionalPrice({ country, price: LICENSE_TEST_PRICES[tier] }), currency: DEFAULT_CURRENCY_CODE })
