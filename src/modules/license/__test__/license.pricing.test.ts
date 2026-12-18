import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import {
  parseTierPrices,
  pppMultiplierKey,
  priceInHours,
  regionName,
  regionalPrice,
  tierOf,
  tierPriceFormat,
} from "~/src/modules/license/license.pricing"

import { ILLUSTRATIVE_HOURLY_RATE } from "~/src/data/marketing"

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
  const prices = { currency: "USD", region: { country: "PL", discount: 0.3 }, tiers: { core: { regional: 174, regular: 249 } } }

  it("reads the stamp the Worker writes", () => {
    expect(parseTierPrices(JSON.stringify(prices))).toStrictEqual(prices)
  })

  it.each([
    "",
    "{",
    JSON.stringify({ ...prices, currency: "dollars" }),
    JSON.stringify({ ...prices, tiers: { enterprise: { regular: 1 } } }),
  ])("ignores a stamp it cannot trust: %j", (stamp) => {
    expect(parseTierPrices(stamp)).toBeUndefined()
  })

  it.each([
    { expected: LICENSE_TIER.CORE, value: "core" },
    { expected: undefined, value: "enterprise" },
    { expected: undefined, value: null },
  ])("reads the tier $value as $expected", ({ expected, value }) => {
    expect(tierOf(value)).toBe(expected)
  })

  it("formats a tier price in the currency Polar charges, without cents for whole amounts", () => {
    expect(new Intl.NumberFormat("en-US", tierPriceFormat("EUR")).format(249)).toBe("€249")
  })

  it("counts the whole hours a price buys at the illustrative rate", () => {
    expect(priceInHours(ILLUSTRATIVE_HOURLY_RATE)).toBe(1)
    expect(priceInHours(ILLUSTRATIVE_HOURLY_RATE + 1)).toBe(2)
  })

  it.each([
    { expected: "Poland", locale: "en-US" },
    { expected: "Polen", locale: "de-DE" },
  ])("names the region in $locale", ({ expected, locale }) => {
    expect(regionName({ country: "PL", locale })).toBe(expected)
  })
})
