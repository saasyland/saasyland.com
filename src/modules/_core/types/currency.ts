import type { CURRENCIES } from "~/src/modules/_core/constants/currency"

export interface Currency {
  code: keyof typeof CURRENCIES
}
