import { describe, expect, it } from "vite-plus/test"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { LOCALES } from "~/src/modules/_core/constants/locale"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { currencyCodes } from "~/src/modules/_core/utils/currency"

import { FLOW_FEATURE } from "~/e2e/data/flows"
import countryNames from "~/messages/en-US/countries.json"
import currencyNames from "~/messages/en-US/currencies.json"
import flowFeatureNames from "~/messages/en-US/flow-features.json"
import localeNames from "~/messages/en-US/locales.json"
import timezoneNames from "~/messages/en-US/timezones.json"

const alphabetically = (left: string, right: string): number => left.localeCompare(right)

describe("the lists with a label for each entry", () => {
  it.each([
    { catalogue: "countries", codes: COUNTRIES.map(({ alpha2 }) => alpha2), names: countryNames },
    { catalogue: "currencies", codes: currencyCodes(), names: currencyNames },
    { catalogue: "flow features", codes: Object.values(FLOW_FEATURE), names: flowFeatureNames },
    { catalogue: "locales", codes: LOCALES.map(({ code }) => code), names: localeNames },
    { catalogue: "timezones", codes: TIMEZONES.map(({ iana }) => iana), names: timezoneNames },
  ])("names exactly the $catalogue that the constants define", ({ codes, names }) => {
    expect(Object.keys(names).toSorted(alphabetically)).toStrictEqual(codes.toSorted(alphabetically))
  })

  it("counts the catalogues on the landing page from the constants", () => {
    expect(REPOSITORY_FACTS).toMatchObject({
      countries: COUNTRIES.length,
      currencies: currencyCodes().length,
      timezones: TIMEZONES.length,
    })
  })
})
