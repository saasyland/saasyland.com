import { describe, expect, it } from "vite-plus/test"

import { CURRENCIES, CURRENCY_CODES, CURRENCY_CODE_LENGTH } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { amountWithCode, fromMinorUnits, toMinorUnits } from "~/src/modules/_core/utils/currency"

describe("currency catalog", () => {
  it("derives one code per catalog entry, uppercase ISO 4217", () => {
    expect.hasAssertions()
    expect(CURRENCY_CODES).toHaveLength(Object.keys(CURRENCIES).length)
    for (const code of CURRENCY_CODES) {
      expect(code).toMatch(/^[A-Z]+$/u)
      expect(code).toHaveLength(CURRENCY_CODE_LENGTH)
    }
  })

  it("contains the store currency", () => {
    expect(CURRENCY_CODES).toContain(DEFAULT_CURRENCY_CODE)
  })

  it.each([
    { amount: 174.3, currency: "USD", minorUnits: 17_430 },
    { amount: 1234.5, currency: "JPY", minorUnits: 1235 },
    { amount: 12.3456, currency: "BHD", minorUnits: 12_346 },
  ] as const)("converts $amount $currency to $minorUnits minor units by the ISO 4217 exponent", ({ amount, currency, minorUnits }) => {
    expect(toMinorUnits({ amount, currency })).toBe(minorUnits)
  })

  it.each([
    { amount: 174.3, currency: "USD", minorUnits: 17_430 },
    { amount: 1235, currency: "JPY", minorUnits: 1235 },
    { amount: 12.346, currency: "BHD", minorUnits: 12_346 },
  ] as const)("reads $minorUnits minor units of $currency as $amount by the ISO 4217 exponent", ({ amount, currency, minorUnits }) => {
    expect(fromMinorUnits({ currency, minorUnits })).toBe(amount)
  })

  it.each([
    { amount: 174.3, currency: "USD", text: "174.30 USD" },
    { amount: 1235, currency: "JPY", text: "1235 JPY" },
    { amount: 12.3456, currency: "BHD", text: "12.346 BHD" },
  ] as const)("writes $amount $currency as $text, with the digits of its ISO 4217 exponent", ({ amount, currency, text }) => {
    expect(amountWithCode({ amount, currency })).toBe(text)
  })
})
