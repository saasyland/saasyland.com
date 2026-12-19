import { CURRENCIES, type CurrencyCode } from "~/src/modules/_core/constants/currency"

const MINOR_UNIT_BASE = 10

export const toMinorUnits = ({ amount, currency }: { readonly amount: number; readonly currency: CurrencyCode }): number =>
  Math.round(amount * MINOR_UNIT_BASE ** CURRENCIES[currency].exponent)

export const fromMinorUnits = ({ currency, minorUnits }: { readonly currency: CurrencyCode; readonly minorUnits: number }): number =>
  minorUnits / MINOR_UNIT_BASE ** CURRENCIES[currency].exponent

export const amountWithCode = ({ amount, currency }: { readonly amount: number; readonly currency: CurrencyCode }): string =>
  `${amount.toFixed(CURRENCIES[currency].exponent)} ${currency}`
