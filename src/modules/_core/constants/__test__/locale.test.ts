import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { LOCALES } from "~/src/modules/_core/constants/locale"

describe("locale catalog", () => {
  it("keeps locale codes unique and BCP 47 shaped", () => {
    expect(new Set(LOCALES.map(({ code }) => code)).size).toBe(LOCALES.length)

    for (const { code } of LOCALES) {
      expect(code).toMatch(/^[a-z]{2}-[A-Z]{2}$/u)
    }
  })

  it("lists every locale the application serves", () => {
    const codes = new Set<string>(LOCALES.map(({ code }) => code))

    expect(I18N.SUPPORTED_LOCALES.filter((locale) => !codes.has(locale))).toStrictEqual([])
  })

  it("references only countries that exist in the country catalog", () => {
    const countries = new Set<string>(COUNTRIES.map(({ alpha2 }) => alpha2))

    expect(LOCALES.filter(({ regionAlpha2 }) => !countries.has(regionAlpha2))).toStrictEqual([])
  })
})
