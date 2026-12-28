import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { PRODUCT_NAMES } from "~/src/modules/_core/constants/product-names"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { Translations } from "~/src/modules/_core/types/translations"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import {
  noBreakSpaceProblems,
  numberSpaceProblems,
  percentSpaceProblems,
  productNameSpaceProblems,
} from "~/src/lib/translations/no-break-spaces"

const NO_BREAK_SPACE = "\u00A0"
const NARROW_NO_BREAK_SPACE = "\u202F"

describe("the marks with a no-break space", () => {
  it("names the marks that take a no-break space for every supported locale", () => {
    expect(Object.keys(TRANSLATIONS.NO_BREAK_SPACES).toSorted(codeUnitOrder)).toStrictEqual(
      [...I18N.SUPPORTED_LOCALES].toSorted(codeUnitOrder),
    )
  })
})

describe(noBreakSpaceProblems, () => {
  it("finds an ordinary or a narrow space before a French mark and inside French quotation marks", () => {
    expect(
      noBreakSpaceProblems({
        locale: I18N.SUPPORTED_LOCALE.FR_FR,
        text: `Attention : la page « Licences${NARROW_NO_BREAK_SPACE}» est prête ; vraiment ?`,
      }),
    ).toStrictEqual([
      "puts U+0020 before “;” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “?” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 after “«” where fr-FR needs a no-break space, U+00A0",
      "puts U+202F before “»” where fr-FR needs a no-break space, U+00A0",
    ])
  })

  it.each(I18N.SUPPORTED_LOCALES)("finds an ordinary space before a separator or a dash in %s", (locale) => {
    expect(noBreakSpaceProblems({ locale, text: "Auth · billing – email — admin" })).toStrictEqual([
      `puts U+0020 before “·” where ${locale} needs a no-break space, U+00A0`,
      `puts U+0020 before “–” where ${locale} needs a no-break space, U+00A0`,
      `puts U+0020 before “—” where ${locale} needs a no-break space, U+00A0`,
    ])
  })

  it.each([
    { locale: I18N.SUPPORTED_LOCALE.DE_DE, text: `Auth${NO_BREAK_SPACE}· Abrechnung${NO_BREAK_SPACE}– und 2020–2026` },
    { locale: I18N.SUPPORTED_LOCALE.UK_UA, text: `Piotr${NO_BREAK_SPACE}— інженер` },
    {
      locale: I18N.SUPPORTED_LOCALE.FR_FR,
      text: `Attention${NO_BREAK_SPACE}: la page «${NO_BREAK_SPACE}Licences${NO_BREAK_SPACE}» est prête${NO_BREAK_SPACE}!`,
    },
    { locale: I18N.SUPPORTED_LOCALE.FR_FR, text: "Lancez bun run check:i18n, puis ouvrez https://saasyland.com/docs?ref=email." },
    { locale: I18N.SUPPORTED_LOCALE.UK_UA, text: "Сторінка «Ліцензії» готова: перевірте її !" },
    { locale: I18N.SUPPORTED_LOCALE.EN_US, text: "Ready ? Open « Licences » : it works ; really !" },
  ] as const)("passes $locale text that needs no other space", ({ locale, text }) => {
    expect(noBreakSpaceProblems({ locale, text })).toStrictEqual([])
  })
})

const spacesPercent = (locale: I18n["locale"]): boolean => {
  const { before }: Translations["noBreakSpaceMarks"] = TRANSLATIONS.NO_BREAK_SPACES[locale]

  return before.includes(TRANSLATIONS.PERCENT_SIGN)
}

describe(percentSpaceProblems, () => {
  it.each(I18N.SUPPORTED_LOCALES)("spaces the percent sign in %s as Intl.NumberFormat formats a percentage there", (locale) => {
    const percentage = new Intl.NumberFormat(locale, { style: "percent" }).format(1)

    expect(spacesPercent(locale)).toBe(percentage === `100${NO_BREAK_SPACE}%`)
  })

  it.each(I18N.SUPPORTED_LOCALES.filter((locale) => !spacesPercent(locale)))("finds any space between a number and “%” in %s", (locale) => {
    expect(percentSpaceProblems({ locale, text: `100 %, 99.9${NO_BREAK_SPACE}% and 50${NARROW_NO_BREAK_SPACE}%` })).toStrictEqual([
      `puts U+0020 before “%” where ${locale} writes it right after its number`,
      `puts U+00A0 before “%” where ${locale} writes it right after its number`,
      `puts U+202F before “%” where ${locale} writes it right after its number`,
    ])
    expect(percentSpaceProblems({ locale, text: "100%, 50%ig, the % sign and 20 – 30%" })).toStrictEqual([])
  })

  it.each(I18N.SUPPORTED_LOCALES.filter((locale) => spacesPercent(locale)))(
    "leaves the space before “%” in %s to the no-break space marks",
    (locale) => {
      expect(percentSpaceProblems({ locale, text: "100 % und 100%" })).toStrictEqual([])
      expect(noBreakSpaceProblems({ locale, text: `100 % and 50${NARROW_NO_BREAK_SPACE}%` })).toStrictEqual([
        `puts U+0020 before “%” where ${locale} needs a no-break space, U+00A0`,
        `puts U+202F before “%” where ${locale} needs a no-break space, U+00A0`,
      ])
      expect(noBreakSpaceProblems({ locale, text: `100${NO_BREAK_SPACE}%` })).toStrictEqual([])
    },
  )
})

describe(numberSpaceProblems, () => {
  it("finds a number apart from the word after it and an abbreviation apart from its number", () => {
    expect(numberSpaceProblems(`Refund within 14 days, 1,000 users, 7${NARROW_NO_BREAK_SPACE}Tage and ISO 20022`)).toStrictEqual([
      "puts another space than U+00A0 in “14 days”, where a no-break space keeps the number with the word after it",
      "puts another space than U+00A0 in “1,000 users”, where a no-break space keeps the number with the word after it",
      "puts another space than U+00A0 in “7\u202FTage”, where a no-break space keeps the number with the word after it",
      "puts another space than U+00A0 in “ISO 20022”, where a no-break space keeps the abbreviation with its number",
    ])
  })

  it("passes no-break spaces and digits that belong to a name", () => {
    expect(
      numberSpaceProblems(
        `Refund within 14${NO_BREAK_SPACE}days, ISO${NO_BREAK_SPACE}20022, a D1 binding, a SHA-256 hash, version 2, 2:15, 16:9.`,
      ),
    ).toStrictEqual([])
  })
})

describe(productNameSpaceProblems, () => {
  it("finds an ordinary or a narrow space inside a product name", () => {
    expect(productNameSpaceProblems(`SaaSy Land czy Open${NARROW_NO_BREAK_SPACE}SaaS: który wybrać`)).toStrictEqual([
      "puts U+202F in “Open SaaS”, where a no-break space, U+00A0, keeps the product name on one line",
      "puts U+0020 in “SaaSy Land”, where a no-break space, U+00A0, keeps the product name on one line",
    ])
  })

  it("passes every product name joined by a no-break space, and other words apart", () => {
    expect(productNameSpaceProblems(PRODUCT_NAMES.map((name) => name.replaceAll(" ", NO_BREAK_SPACE)).join(", "))).toStrictEqual([])
    expect(productNameSpaceProblems("SaaS on Cloudflare Workers, with Clerk and Auth.js")).toStrictEqual([])
  })

  it("lists every product name once, in alphabetical order, with a space to keep", () => {
    expect(PRODUCT_NAMES).toStrictEqual([...new Set(PRODUCT_NAMES)].toSorted(codeUnitOrder))
    expect(PRODUCT_NAMES.filter((name) => !name.includes(" "))).toStrictEqual([])
  })
})
