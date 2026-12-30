import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import type { Feature } from "~/src/modules/_core/types/feature"
import { isAvailable } from "~/src/modules/_core/utils/feature"
import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { decodeJson } from "~/src/lib/encoding/decode-json"
import { readCookie } from "~/src/lib/http/cookie"

const PPP_MULTIPLIERS: ReadonlyMap<string, number> = new Map(
  LICENSE.PPP.TIERS.flatMap(({ countries, multiplier }) => countries.map((country) => [country, multiplier] as const)),
)

const getPppMultiplier = (countryCode: string | undefined): number => PPP_MULTIPLIERS.get(countryCode?.toUpperCase() ?? "") ?? 1

export const pppMultiplierKey = (countryCode: string | undefined): number => Math.round(getPppMultiplier(countryCode) * LICENSE.PPP.PERCENT)

export const regionalPrice = ({ amount, multiplierKey }: { readonly amount: number; readonly multiplierKey: number }): number =>
  Math.floor((amount * multiplierKey) / LICENSE.PPP.PERCENT)

export const parseTierPrices = (stamp: string) => {
  const [prices] = decodeJson({ schema: licenseZodSchemas.tierPrices, text: stamp })

  return prices
}

export const priceInHours = (amount: number): number => Math.ceil(amount / LICENSE.ILLUSTRATIVE_HOURLY_RATE)

export const regionName = ({ country, locale }: { readonly country: string; readonly locale: I18n["locale"] }): string =>
  String(new Intl.DisplayNames([locale], LICENSE.REGION_NAME_OPTIONS).of(country))

export const subscribeToRegionalPricingChoice = (onChange: () => void): (() => void) => {
  globalThis.addEventListener(LICENSE.PPP.CHOICE_EVENT, onChange)

  return () => {
    globalThis.removeEventListener(LICENSE.PPP.CHOICE_EVENT, onChange)
  }
}

export const isRegionalPricingDeclined = (): boolean =>
  readCookie({ header: document.cookie, name: LICENSE.PPP.COOKIE }) === LICENSE.PPP.DECLINED

export const chooseRegionalPricing = (isSelected: boolean): void => {
  writeCookie({ name: LICENSE.PPP.COOKIE, value: isSelected ? "" : LICENSE.PPP.DECLINED })
  globalThis.dispatchEvent(new Event(LICENSE.PPP.CHOICE_EVENT))
}

export const tierFeaturesWith = ({
  status,
  tier,
}: {
  readonly status: Feature["status"]
  readonly tier: (typeof LICENSE.TIERS)[number]
}): readonly { readonly id: string }[] => {
  const features: readonly { readonly id: string; readonly status: Feature["status"] }[] = PRICING.TIER_FEATURES[tier]

  return features.filter((feature) => feature.status === status)
}

export const tierFeatureStatuses = (tier: (typeof LICENSE.TIERS)[number]): readonly Feature["status"][] =>
  FEATURE.STATUSES.filter((status) => isAvailable(status) || tierFeaturesWith({ status, tier }).some(Boolean))
