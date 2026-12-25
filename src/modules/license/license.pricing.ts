import * as zod from "zod"

import type { CountryCode } from "~/src/modules/_core/constants/country"
import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"

import { ILLUSTRATIVE_HOURLY_RATE } from "~/src/data/marketing"

import { decodeJson } from "~/src/lib/decode-json"

const FULL_PRICE_MULTIPLIER = 1

export const PPP_PERCENT = 100

export const PPP_TIERS = [
  { countries: ["CY", "EE", "GR", "KR", "LT", "LV", "PT", "TW"], multiplier: 0.8 },
  { countries: ["BG", "BR", "CL", "CZ", "HU", "MX", "MY", "PL", "RO", "SK", "ZA"], multiplier: 0.7 },
  { countries: ["CO", "ID", "IN", "PE", "PH", "TH", "TR", "VN"], multiplier: 0.6 },
  { countries: ["BD", "EG", "KE", "MA", "NG", "PK", "UA"], multiplier: 0.5 },
] as const satisfies readonly { countries: readonly CountryCode[]; multiplier: number }[]

const PPP_MULTIPLIERS: ReadonlyMap<string, number> = new Map(
  PPP_TIERS.flatMap(({ countries, multiplier }) => countries.map((country) => [country, multiplier] as const)),
)

const getPppMultiplier = (countryCode: string | undefined): number =>
  PPP_MULTIPLIERS.get(countryCode?.toUpperCase() ?? "") ?? FULL_PRICE_MULTIPLIER

export const pppMultiplierKey = (countryCode: string | undefined): number => Math.round(getPppMultiplier(countryCode) * PPP_PERCENT)

export const regionalPrice = ({ amount, multiplierKey }: { readonly amount: number; readonly multiplierKey: number }): number =>
  Math.floor((amount * multiplierKey) / PPP_PERCENT)

export const PPP_ATTRIBUTE = "data-ppp"

export const PPP_COOKIE = "regional_pricing"

export const PPP_DECLINED = "off"

export const PPP_CHOICE_EVENT = "regional-pricing-choice"

export const TIER_PRICE_SLOT = {
  HOURS: "data-tier-hours",
  OFFERS: "data-tier-offers",
  PRICE: "data-tier-price",
  REGION: "data-regional-region",
  REGIONAL_DISCOUNT: "data-regional-discount",
  REGIONAL_PRICE: "data-tier-regional-price",
  REGIONAL_TEXT: "data-regional-text",
  STAMP: "data-tier-prices",
} as const

const CURRENCY_CODE = /^[A-Z]{3}$/u

const COUNTRY_CODE = /^[A-Z]{2}$/u

const tierAmountsSchema = zod.object({ regional: zod.number().nonnegative().optional(), regular: zod.number().nonnegative() })

const regionSchema = zod.object({ country: zod.string().regex(COUNTRY_CODE), discount: zod.number().positive().max(FULL_PRICE_MULTIPLIER) })

export const tierPricesSchema = zod.object({
  currency: zod.string().regex(CURRENCY_CODE),
  region: regionSchema.optional(),
  tiers: zod.partialRecord(zod.enum(LICENSE_TIERS), tierAmountsSchema),
})

export type TierPrices = zod.output<typeof tierPricesSchema>

export const parseTierPrices = (stamp: string): TierPrices | undefined => {
  const [prices] = decodeJson(stamp)

  return tierPricesSchema.safeParse(prices).data
}

export const tierOf = (value: string | null): LicenseTier | undefined => LICENSE_TIERS.find((tier) => tier === value)

export const tierPriceFormat = (currency: string) => ({ ...CURRENCY_FORMAT, currency })

export const TIER_HOURS_FORMAT = { style: "unit", unit: "hour", unitDisplay: "long" } as const

export const REGIONAL_DISCOUNT_FORMAT = { style: "percent" } as const

export const priceInHours = (amount: number): number => Math.ceil(amount / ILLUSTRATIVE_HOURLY_RATE)

const REGION_NAME_OPTIONS = { fallback: "code", type: "region" } as const

export const regionName = ({ country, locale }: { readonly country: string; readonly locale: string }): string =>
  String(new Intl.DisplayNames([locale], REGION_NAME_OPTIONS).of(country))
