import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { COUNTRY_CODES, type CountryCode } from "~/src/modules/_core/constants/country"

const COUNTRY_CODE_SET: ReadonlySet<string> = new Set(COUNTRY_CODES)

export const isCountryCode = (value = ""): value is CountryCode => COUNTRY_CODE_SET.has(value)

export const requestCountry = (headers: Headers | undefined): CountryCode | undefined => {
  const code = headers?.get(COUNTRY_HEADER)?.toUpperCase()

  return COUNTRY_CODES.find((country) => country === code)
}
