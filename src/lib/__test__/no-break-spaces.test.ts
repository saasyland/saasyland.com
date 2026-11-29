import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { NO_BREAK_SPACES, noBreakSpaceProblems, numberSpaceProblems } from "~/src/lib/no-break-spaces"

const NO_BREAK_SPACE = "\u00A0"
const NARROW_NO_BREAK_SPACE = "\u202F"

describe("NO_BREAK_SPACES", () => {
  it("names the marks that take a no-break space for every supported locale", () => {
    expect(Object.keys(NO_BREAK_SPACES).toSorted()).toEqual([...I18N.SUPPORTED_LOCALES].toSorted())
  })
})

describe("noBreakSpaceProblems", () => {
  it("finds an ordinary or a narrow space before a French mark and inside French quotation marks", () => {
    expect(
      noBreakSpaceProblems({
        locale: "fr-FR",
        text: `Attention : la page « Licences${NARROW_NO_BREAK_SPACE}» est prête ; vraiment ?`,
      }),
    ).toEqual([
      "puts U+0020 before “;” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “?” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 after “«” where fr-FR needs a no-break space, U+00A0",
      "puts U+202F before “»” where fr-FR needs a no-break space, U+00A0",
    ])
  })

  it.each(I18N.SUPPORTED_LOCALES)("finds an ordinary space before a separator or a dash in %s", (locale) => {
    expect(noBreakSpaceProblems({ locale, text: "Auth · billing – email — admin" })).toEqual([
      `puts U+0020 before “·” where ${locale} needs a no-break space, U+00A0`,
      `puts U+0020 before “–” where ${locale} needs a no-break space, U+00A0`,
      `puts U+0020 before “—” where ${locale} needs a no-break space, U+00A0`,
    ])
  })

  it.each([
    { locale: "de-DE", text: `Auth${NO_BREAK_SPACE}· Abrechnung${NO_BREAK_SPACE}– und 2020–2026` },
    { locale: "uk-UA", text: `Piotr${NO_BREAK_SPACE}— інженер` },
    {
      locale: "fr-FR",
      text: `Attention${NO_BREAK_SPACE}: la page «${NO_BREAK_SPACE}Licences${NO_BREAK_SPACE}» est prête${NO_BREAK_SPACE}!`,
    },
    { locale: "fr-FR", text: "Lancez bun run check:i18n, puis ouvrez https://saasyland.com/docs?ref=email." },
    { locale: "uk-UA", text: "Сторінка «Ліцензії» готова: перевірте її !" },
    { locale: "en-US", text: "Ready ? Open « Licences » : it works ; really !" },
  ] as const)("passes $locale text that needs no other space", ({ locale, text }) => {
    expect(noBreakSpaceProblems({ locale, text })).toEqual([])
  })
})

describe("numberSpaceProblems", () => {
  it("finds a number apart from the word after it and an abbreviation apart from its number", () => {
    expect(numberSpaceProblems(`Refund within 14 days, 1,000 users, 7${NARROW_NO_BREAK_SPACE}Tage and ISO 20022`)).toEqual([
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
    ).toEqual([])
  })
})
