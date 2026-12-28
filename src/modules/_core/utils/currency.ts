import { CURRENCIES } from "~/src/modules/_core/constants/currency"
import type { Currency } from "~/src/modules/_core/types/currency"

const MINOR_UNIT_BASE = 10

const isCurrencyCode = (code: string): code is Currency["code"] => Object.hasOwn(CURRENCIES, code)

export const currencyCodes = (): Currency["code"][] => Object.keys(CURRENCIES).filter((code) => isCurrencyCode(code))

export const toMinorUnits = ({ amount, currency }: { readonly amount: number; readonly currency: Currency["code"] }): number =>
  Math.round(amount * MINOR_UNIT_BASE ** CURRENCIES[currency].exponent)

export const fromMinorUnits = ({ currency, minorUnits }: { readonly currency: Currency["code"]; readonly minorUnits: number }): number =>
  minorUnits / MINOR_UNIT_BASE ** CURRENCIES[currency].exponent

export const amountWithCode = ({ amount, currency }: { readonly amount: number; readonly currency: Currency["code"] }): string =>
  `${amount.toFixed(CURRENCIES[currency].exponent)} ${currency}`
