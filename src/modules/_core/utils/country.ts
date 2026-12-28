import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { Country } from "~/src/modules/_core/types/country"

export const isCountryCode = (value?: string): value is Country["code"] => COUNTRIES.some(({ alpha2 }) => alpha2 === value)

export const requestCountry = (headers: Headers | undefined): Country["code"] | undefined => {
  const code = headers?.get(HTTP.HEADER.COUNTRY)?.toUpperCase()

  return COUNTRIES.find(({ alpha2 }) => alpha2 === code)?.alpha2
}
