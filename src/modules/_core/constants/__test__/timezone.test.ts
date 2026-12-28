import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"

describe("timezone catalog", () => {
  it("names each time zone once", () => {
    expect(new Set(TIMEZONES.map(({ iana }) => iana)).size).toBe(TIMEZONES.length)
  })

  it("contains the default timezone", () => {
    expect(TIMEZONES.map(({ iana }) => iana)).toContain(I18N.DEFAULT_TIMEZONE)
    expect(I18N.DEFAULT_TIMEZONE).toBe("UTC")
  })

  it("keeps IANA area/location formatting for every zone except UTC", () => {
    for (const { iana } of TIMEZONES.filter((timezone) => timezone.iana !== I18N.DEFAULT_TIMEZONE)) {
      expect(iana).toMatch(/^[A-Za-z]+\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?$/u)
    }
  })

  it("references only countries that exist in the country catalog, and none for UTC", () => {
    const countries = new Set<string | undefined>(COUNTRIES.map(({ alpha2 }) => alpha2))

    expect(TIMEZONES.filter(({ country }) => !countries.has(country)).map(({ iana }) => iana)).toStrictEqual([I18N.DEFAULT_TIMEZONE])
  })
})
