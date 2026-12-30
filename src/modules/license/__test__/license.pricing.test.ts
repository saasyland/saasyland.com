import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"
import {
  parseTierPrices,
  pppMultiplierKey,
  priceInHours,
  regionName,
  regionalPrice,
  tierFeatureStatuses,
} from "~/src/modules/license/license.pricing"

describe("the regional bands the licence checkout charges", () => {
  it.each([
    { country: "PT", key: 80 },
    { country: "pl", key: 70 },
    { country: "IN", key: 60 },
    { country: "UA", key: 50 },
    { country: undefined, key: 100 },
    { country: "US", key: 100 },
    { country: "XX", key: 100 },
  ])("keeps $key% of the price for $country", ({ country, key }) => {
    expect(pppMultiplierKey(country)).toBe(key)
  })

  it("rounds a regional price down to whole dollars and keeps the full price whole", () => {
    expect([100, 80, 70, 60, 50].map((key) => regionalPrice({ amount: 249, multiplierKey: key }))).toStrictEqual([249, 199, 174, 149, 124])
  })
})

describe("the tier prices a page carries", () => {
  const prices = {
    currency: DEFAULT_CURRENCY.CODE,
    region: { country: "PL", discount: 0.3 },
    tiers: { core: { regional: 174, regular: 249 } },
  }

  const written = JSON.stringify(prices)

  it("reads the stamp the Worker writes", () => {
    expect(parseTierPrices(written)).toStrictEqual(prices)
  })

  it.each(["", "{", written.replace(DEFAULT_CURRENCY.CODE, "dollars"), written.replace(LICENSE.TIER.CORE, "enterprise")])(
    "ignores a stamp it cannot trust: %j",
    (stamp) => {
      expect(parseTierPrices(stamp)).toBeUndefined()
    },
  )

  it("counts the whole hours a price buys at the illustrative rate", () => {
    expect(priceInHours(LICENSE.ILLUSTRATIVE_HOURLY_RATE)).toBe(1)
    expect(priceInHours(LICENSE.ILLUSTRATIVE_HOURLY_RATE + 1)).toBe(2)
  })

  it.each([
    { expected: "Poland", locale: I18N.SUPPORTED_LOCALE.EN_US },
    { expected: "Polen", locale: I18N.SUPPORTED_LOCALE.DE_DE },
  ] as const)("names the region in $locale", ({ expected, locale }) => {
    expect(regionName({ country: "PL", locale })).toBe(expected)
  })
})

describe("the features of a tier", () => {
  it("groups a tier's features under available always, and under arriving only when one of them is", () => {
    for (const tier of LICENSE.TIERS) {
      const statuses = PRICING.TIER_FEATURES[tier].map(({ status }) => status)

      expect(tierFeatureStatuses(tier)).toStrictEqual([
        FEATURE.STATUS.AVAILABLE,
        ...new Set(statuses.filter((status) => status === FEATURE.STATUS.ARRIVING)),
      ])
    }
  })
})
