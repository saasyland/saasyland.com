import { describe, expect, it } from "vite-plus/test"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { COUNTRIES, type CountryCode } from "~/src/modules/_core/constants/country"
import { CURRENCIES } from "~/src/modules/_core/constants/currency"
import { isCountryCode, requestCountry } from "~/src/modules/_core/utils/country"

describe("country catalog", () => {
  it("keeps alpha-2 codes unique and uppercase", () => {
    expect.hasAssertions()
    const codes = COUNTRIES.map((country) => country.alpha2)
    expect(new Set(codes).size).toBe(COUNTRIES.length)
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z]{2}$/u)
    }
  })

  it("references only currencies that exist in the currency catalog", () => {
    expect.hasAssertions()
    for (const country of COUNTRIES) {
      expect(CURRENCIES).toHaveProperty(country.currency)
    }
  })

  it("contains the United States with its ISO identifiers", () => {
    expect.hasAssertions()
    const us: CountryCode = "US"
    const entry = COUNTRIES.find((country) => country.alpha2 === us)
    expect(entry).toMatchObject({ alpha3: "USA", currency: "USD", numeric: "840" })
  })
})

describe("isCountryCode", () => {
  it("accepts a code of the catalogue as it is written there", () => {
    expect(isCountryCode("PL")).toBe(true)
  })

  it.each(["XX", "pl", "", undefined])("refuses %j, which is no code of the catalogue", (value) => {
    expect(isCountryCode(value)).toBe(false)
  })
})

describe("requestCountry", () => {
  it.each([
    ["PL", "PL"],
    ["pl", "PL"],
    ["Us", "US"],
  ])("reads the country header %s as the catalogue code %s", (header, code) => {
    expect(requestCountry(new Headers({ [COUNTRY_HEADER]: header }))).toBe(code)
  })

  it.each(["XX", "T1", "ZZ", "", "POL"])("treats the country header %j, which names no country of the catalogue, as unknown", (header) => {
    expect(requestCountry(new Headers({ [COUNTRY_HEADER]: header }))).toBeUndefined()
  })

  it("treats a request without the header or without headers as unknown", () => {
    expect(requestCountry(new Headers())).toBeUndefined()
    expect(requestCountry(undefined)).toBeUndefined()
  })
})
