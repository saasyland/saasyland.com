import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { parseTierPrices, priceInHours, regionName, regionalAmount, tierOf, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { ILLUSTRATIVE_HOURLY_RATE } from "~/src/data/marketing"

describe("a regional price", () => {
  it.each([
    { basisPoints: 0, expected: 249, regular: 249 },
    { basisPoints: 2000, expected: 199, regular: 249 },
    { basisPoints: 3000, expected: 279, regular: 399 },
    { basisPoints: 5000, expected: 449, regular: 899 },
  ])("takes $basisPoints basis points off $regular and rounds down to $expected", ({ basisPoints, expected, regular }) => {
    expect(regionalAmount(regular, basisPoints)).toBe(expected)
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
    expect(regionName(locale, "PL")).toBe(expected)
  })
})
