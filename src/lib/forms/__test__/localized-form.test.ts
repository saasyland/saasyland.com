import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"

import { invalidLocales, isFilled, localeOfField, localeStatuses } from "~/src/lib/forms/localized-form"

const stateOf = ({ locale, statuses }: { readonly locale: I18n["locale"]; readonly statuses: ReturnType<typeof localeStatuses> }) =>
  statuses.find((status) => status.id === locale)?.state

describe(isFilled, () => {
  it("counts text and lists with something in them", () => {
    expect(isFilled({ locale: I18N.SUPPORTED_LOCALE.EN_US, value: { [I18N.SUPPORTED_LOCALE.EN_US]: "Title" } })).toBe(true)
    expect(
      isFilled({ locale: I18N.SUPPORTED_LOCALE.EN_US, value: { [I18N.SUPPORTED_LOCALE.EN_US]: [{ id: "0", text: "Ship it" }] } }),
    ).toBe(true)
  })

  it("treats blank text, blank items and a missing language as empty", () => {
    expect(isFilled({ locale: I18N.SUPPORTED_LOCALE.EN_US, value: { [I18N.SUPPORTED_LOCALE.EN_US]: "  " } })).toBe(false)
    expect(
      isFilled({
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        value: {
          [I18N.SUPPORTED_LOCALE.EN_US]: [
            { id: "0", text: "" },
            { id: "1", text: " " },
          ],
        },
      }),
    ).toBe(false)
    expect(isFilled({ locale: I18N.SUPPORTED_LOCALE.PL_PL, value: { [I18N.SUPPORTED_LOCALE.EN_US]: "Title" } })).toBe(false)
  })
})

describe(localeOfField, () => {
  it("finds the language in a field path, inside lists too", () => {
    expect(localeOfField("title.pl-PL")).toBe(I18N.SUPPORTED_LOCALE.PL_PL)
    expect(localeOfField("outcomes.de-DE[2]")).toBe(I18N.SUPPORTED_LOCALE.DE_DE)
    expect(localeOfField("keyMoments[0].label.ja-JP")).toBe(I18N.SUPPORTED_LOCALE.JA_JP)
  })

  it("returns nothing for a path without a language", () => {
    expect(localeOfField("slug")).toBeUndefined()
  })
})

describe(invalidLocales, () => {
  it("lists the languages whose fields show an error, in the supported order", () => {
    expect(
      invalidLocales({
        errorMap: {
          onChange: {
            slug: ["slugInvalid"],
            "summary.uk-UA": ["textTooLong"],
            "title.de-DE": ["textTooLong"],
            "title.pl-PL": ["textTooLong"],
          },
        },
        fieldMeta: {
          slug: { isBlurred: true },
          "summary.uk-UA": { isBlurred: true },
          "title.de-DE": { isBlurred: true },
          "title.en-US": { isBlurred: true },
          "title.pl-PL": { isBlurred: false },
        },
      }),
    ).toStrictEqual([I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.UK_UA])
  })

  it("lists none while the form is valid", () => {
    expect(invalidLocales({ errorMap: {}, fieldMeta: { "title.de-DE": { isBlurred: true } } })).toStrictEqual([])
  })
})

describe(localeStatuses, () => {
  it("rates each language against the fields the default language fills", () => {
    const statuses = localeStatuses({
      invalid: [I18N.SUPPORTED_LOCALE.FR_FR],
      values: [
        { [I18N.SUPPORTED_LOCALE.DE_DE]: "Titel", [I18N.SUPPORTED_LOCALE.EN_US]: "Title", [I18N.SUPPORTED_LOCALE.PL_PL]: "Tytuł" },
        { [I18N.SUPPORTED_LOCALE.EN_US]: "Summary", [I18N.SUPPORTED_LOCALE.PL_PL]: "Opis" },
        { [I18N.SUPPORTED_LOCALE.DE_DE]: "", [I18N.SUPPORTED_LOCALE.EN_US]: "" },
      ],
    })

    expect(statuses.map((status) => status.id)).toStrictEqual(I18N.SUPPORTED_LOCALES)
    expect(stateOf({ locale: I18N.DEFAULT_LOCALE, statuses })).toBe(LOCALIZED_TEXT.STATE.COMPLETE)
    expect(stateOf({ locale: I18N.SUPPORTED_LOCALE.PL_PL, statuses })).toBe(LOCALIZED_TEXT.STATE.COMPLETE)
    expect(stateOf({ locale: I18N.SUPPORTED_LOCALE.DE_DE, statuses })).toBe(LOCALIZED_TEXT.STATE.PARTIAL)
    expect(stateOf({ locale: I18N.SUPPORTED_LOCALE.JA_JP, statuses })).toBe(LOCALIZED_TEXT.STATE.MISSING)
    expect(stateOf({ locale: I18N.SUPPORTED_LOCALE.FR_FR, statuses })).toBe(LOCALIZED_TEXT.STATE.INVALID)
  })

  it("leaves every language missing while the default language is empty", () => {
    const statuses = localeStatuses({
      invalid: [],
      values: [{ [I18N.SUPPORTED_LOCALE.DE_DE]: "Titel", [I18N.SUPPORTED_LOCALE.EN_US]: "" }],
    })

    expect(new Set(statuses.map((status) => status.state))).toStrictEqual(new Set([LOCALIZED_TEXT.STATE.MISSING]))
  })
})
