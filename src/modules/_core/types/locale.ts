import type { LOCALES } from "~/src/modules/_core/constants/locale"

export interface Locale {
  code: (typeof LOCALES)[number]["code"]
  direction: (typeof LOCALES)[number]["dir"]
}
