import { describe, expect, it } from "vite-plus/test"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { CURRENCIES } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { isCountryCode, requestCountry } from "~/src/modules/_core/utils/country"

describe("country catalog", () => {
  it("keeps ISO 3166-1 alpha-2 codes unique and uppercase", () => {
    expect(new Set(COUNTRIES.map(({ alpha2 }) => alpha2)).size).toBe(COUNTRIES.length)

    for (const { alpha2 } of COUNTRIES) {
      expect(alpha2).toMatch(/^[A-Z]+$/u)
      expect(alpha2).toHaveLength(ZOD_FIELDS.COUNTRY_CODE_LENGTH)
    }
  })

  it("references only currencies that exist in the currency catalog", () => {
    for (const { currency } of COUNTRIES) {
      expect(CURRENCIES).toHaveProperty(currency)
    }
  })

  it("contains the United States with its ISO identifiers", () => {
    expect(COUNTRIES.find(({ alpha2 }) => alpha2 === "US")).toMatchObject({
      alpha3: "USA",
      currency: DEFAULT_CURRENCY.CODE,
      numeric: "840",
    })
  })
})

describe(isCountryCode, () => {
  it("accepts a code of the catalogue as it is written there", () => {
    expect(isCountryCode("PL")).toBe(true)
  })

  it.each(["XX", "pl", "", undefined])("refuses %j, which is no code of the catalogue", (value) => {
    expect(isCountryCode(value)).toBe(false)
  })
})

describe(requestCountry, () => {
  it.each([
    ["PL", "PL"],
    ["pl", "PL"],
    ["Us", "US"],
  ])("reads the country header %s as the catalogue code %s", (header, code) => {
    expect(requestCountry(new Headers({ [HTTP.HEADER.COUNTRY]: header }))).toBe(code)
  })

  it.each(["XX", "T1", "ZZ", "", "POL"])("treats the country header %j, which names no country of the catalogue, as unknown", (header) => {
    expect(requestCountry(new Headers({ [HTTP.HEADER.COUNTRY]: header }))).toBeUndefined()
  })

  it("treats a request without the header or without headers as unknown", () => {
    expect(requestCountry(new Headers())).toBeUndefined()
    expect(requestCountry(undefined)).toBeUndefined()
  })
})
