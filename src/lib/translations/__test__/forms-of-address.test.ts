import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FORMS_OF_ADDRESS } from "~/src/modules/_core/constants/forms-of-address"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { formOfAddressProblems } from "~/src/lib/translations/forms-of-address"

const problem = ({ locale, word }: { readonly locale: I18n["locale"]; readonly word: string }): string =>
  `uses “${word}” where ${locale} addresses the reader as “${FORMS_OF_ADDRESS[locale].form}”`

describe("the forms of address", () => {
  it("names one form of address for every supported locale", () => {
    expect(Object.keys(FORMS_OF_ADDRESS).toSorted(codeUnitOrder)).toStrictEqual([...I18N.SUPPORTED_LOCALES].toSorted(codeUnitOrder))
  })
})

describe(formOfAddressProblems, () => {
  it.each([
    {
      found: ["Sie", "Ihre", "Ihrem"],
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      text: "Bitte geben Sie Ihre Daten ein, um sich bei Ihrem Konto anzumelden.",
    },
    { found: ["Dich", "Du"], locale: I18N.SUPPORTED_LOCALE.DE_DE, text: "Melde Dich an, sobald Du bereit bist." },
    { found: ["Tu", "ta"], locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Tu ne peux pas modifier ta propre adresse." },
    { found: ["t'"], locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Le lien t'attend dans la boîte de réception." },
    { found: ["toi"], locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Pour continuer, reconnecte-toi." },
    {
      found: ["usted", "Ud."],
      locale: I18N.SUPPORTED_LOCALE.ES_ES,
      text: "Al registrarse, usted acepta los términos. Ud. puede cancelar.",
    },
    {
      found: ["detenga", "Ejecute", "Instale", "Vea", "Elija", "abra"],
      locale: I18N.SUPPORTED_LOCALE.ES_ES,
      text: "Ya responde, así que detenga el otro servidor. Ejecute la suite.\n- Instale las dependencias.\n## Vea también\nPor eso: ¿Elija un plan? Por lo tanto abra el panel.",
    },
    {
      found: ["vostra", "Lei", "Suo"],
      locale: I18N.SUPPORTED_LOCALE.IT_IT,
      text: "Potete usare la vostra licenza, e Lei resta responsabile del Suo account.",
    },
    { found: ["である", "だ"], locale: I18N.SUPPORTED_LOCALE.JA_JP, text: "型は契約である。これは制約だ。" },
    {
      found: ["twoje", "Pan"],
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      text: "Zablokowaliśmy żądanie, aby chronić twoje konto, o czym Pan wie.",
    },
    { found: ["te"], locale: I18N.SUPPORTED_LOCALE.PT_BR, text: "Uma vez, e depois os vendedores te cobram." },
    { found: ["Твоя", "Ваш"], locale: I18N.SUPPORTED_LOCALE.UK_UA, text: "Твоя команда готова, і Ваш ключ теж." },
  ] as const)("finds $found in $locale text", ({ found, locale, text }) => {
    expect(formOfAddressProblems({ locale, text })).toStrictEqual(found.map((word) => problem({ locale, word })))
  })

  it.each([
    {
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      text: "Sie laufen im Worker. Ihre Werte stammen aus dem Code, und sie bleiben gleich, wie ihr Autor sie schrieb.",
    },
    { locale: I18N.SUPPORTED_LOCALE.DE_DE, text: "## Was die Bereiche hinzufügen\n\nSie deklarieren ihre Routen selbst." },
    { locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Le ton du texte reste neutre, et vous pouvez le changer." },
    { locale: I18N.SUPPORTED_LOCALE.ES_ES, text: "La CLI escribe su configuración y tú decides qué conservar." },
    { locale: I18N.SUPPORTED_LOCALE.ES_ES, text: "Espera a que el servidor se detenga y ejecuta la suite para que el código se ejecute." },
    { locale: I18N.SUPPORTED_LOCALE.IT_IT, text: "Lei ha scritto il codice. Non vi è nulla da rimborsare." },
    { locale: I18N.SUPPORTED_LOCALE.JA_JP, text: "誰もが「これは契約だ。」と言います。型は契約です。" },
    { locale: I18N.SUPPORTED_LOCALE.PL_PL, text: "Twoje konto jest bezpieczne, a ci użytkownicy też, jak każde państwo członkowskie." },
    { locale: I18N.SUPPORTED_LOCALE.PT_BR, text: "A equipe de TI configura o seu projeto para você." },
    { locale: I18N.SUPPORTED_LOCALE.UK_UA, text: "## Що купує один платіж\n\nВи купуєте не код. Вам не потрібні інструменти." },
    { locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Voir https://example.com/tu/te et [le guide](/docs/ta) pour vous." },
    { locale: I18N.SUPPORTED_LOCALE.EN_US, text: "Read the documentation before you pay." },
  ] as const)("passes the $locale text that addresses the reader its own way", ({ locale, text }) => {
    expect(formOfAddressProblems({ locale, text })).toStrictEqual([])
  })
})
