import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { isPolarCheckoutTranslated, polarCheckoutLanguage } from "~/src/integrations/polar/polar.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

describe("the language of Polar's checkout", () => {
  it("opens Polar's checkout in the language of each locale Polar translates, and in English for the others", () => {
    expect(Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, polarCheckoutLanguage(locale)]))).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.DE_DE]: "de",
      [I18N.SUPPORTED_LOCALE.EN_US]: "en",
      [I18N.SUPPORTED_LOCALE.ES_ES]: "es",
      [I18N.SUPPORTED_LOCALE.FR_FR]: "fr",
      [I18N.SUPPORTED_LOCALE.IT_IT]: "it",
      [I18N.SUPPORTED_LOCALE.JA_JP]: "ja",
      [I18N.SUPPORTED_LOCALE.PL_PL]: "pl",
      [I18N.SUPPORTED_LOCALE.PT_BR]: "pt",
      [I18N.SUPPORTED_LOCALE.UK_UA]: POLAR.CHECKOUT.LANGUAGES[I18N.DEFAULT_LOCALE],
    })
    expect(I18N.SUPPORTED_LOCALES.filter((locale) => !isPolarCheckoutTranslated(locale))).toStrictEqual([I18N.SUPPORTED_LOCALE.UK_UA])
  })
})
