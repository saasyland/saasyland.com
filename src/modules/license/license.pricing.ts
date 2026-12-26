import * as zod from "zod"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import {
  COUNTRY_CODE_PATTERN,
  CURRENCY_CODE_PATTERN,
  ILLUSTRATIVE_HOURLY_RATE,
  LICENSE_TIERS,
  PPP_PERCENT,
  PPP_TIERS,
  REGION_NAME_OPTIONS,
} from "~/src/modules/license/license.constants"

import { decodeJson } from "~/src/lib/encoding/decode-json"

const PPP_MULTIPLIERS: ReadonlyMap<string, number> = new Map(
  PPP_TIERS.flatMap(({ countries, multiplier }) => countries.map((country) => [country, multiplier] as const)),
)

const getPppMultiplier = (countryCode: string | undefined): number => PPP_MULTIPLIERS.get(countryCode?.toUpperCase() ?? "") ?? 1

export const pppMultiplierKey = (countryCode: string | undefined): number => Math.round(getPppMultiplier(countryCode) * PPP_PERCENT)

export const regionalPrice = ({ amount, multiplierKey }: { readonly amount: number; readonly multiplierKey: number }): number =>
  Math.floor((amount * multiplierKey) / PPP_PERCENT)

const tierAmountsSchema = zod.object({ regional: zod.number().nonnegative().optional(), regular: zod.number().nonnegative() })

const regionSchema = zod.object({
  country: zod.string().regex(COUNTRY_CODE_PATTERN),
  discount: zod.number().positive().max(1),
})

export const tierPricesSchema = zod.object({
  currency: zod.string().regex(CURRENCY_CODE_PATTERN),
  region: regionSchema.optional(),
  tiers: zod.partialRecord(zod.enum(LICENSE_TIERS), tierAmountsSchema),
})

export type TierPrices = zod.output<typeof tierPricesSchema>

export const parseTierPrices = (stamp: string): TierPrices | undefined => {
  const [prices] = decodeJson(stamp)

  return tierPricesSchema.safeParse(prices).data
}

export const tierPriceFormat = (currency: string) => ({ ...CURRENCY_FORMAT, currency })

export const priceInHours = (amount: number): number => Math.ceil(amount / ILLUSTRATIVE_HOURLY_RATE)

export const regionName = ({ country, locale }: { readonly country: string; readonly locale: string }): string =>
  String(new Intl.DisplayNames([locale], REGION_NAME_OPTIONS).of(country))
