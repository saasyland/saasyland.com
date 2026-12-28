import type { COUNTRIES } from "~/src/modules/_core/constants/country"

export interface Country {
  code: (typeof COUNTRIES)[number]["alpha2"]
}
