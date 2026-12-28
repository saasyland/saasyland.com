import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CURRENCIES } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"

describe("store currency", () => {
  it("formats prices in the store currency, rounded to its ISO 4217 minor unit", () => {
    const { currency, maximumFractionDigits } = new Intl.NumberFormat(
      I18N.SUPPORTED_LOCALE.EN_US,
      I18N.FORMATS.number.price,
    ).resolvedOptions()

    expect(currency).toBe(DEFAULT_CURRENCY.CODE)
    expect(maximumFractionDigits).toBe(CURRENCIES[DEFAULT_CURRENCY.CODE].exponent)
  })
})
