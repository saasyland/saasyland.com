import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import { invalidLocales, isFilled, localeOfPath, localeStatuses } from "~/src/lib/forms/localized-form"

const stateOf = ({ locale, statuses }: { readonly locale: string; readonly statuses: ReturnType<typeof localeStatuses> }) =>
  statuses.find((status) => status.id === locale)?.state

describe("isFilled", () => {
  it("counts text and lists with something in them", () => {
    expect(isFilled({ locale: "en-US", value: { "en-US": "Title" } })).toBe(true)
    expect(isFilled({ locale: "en-US", value: { "en-US": [{ id: "0", text: "Ship it" }] } })).toBe(true)
  })

  it("treats blank text, blank items and a missing language as empty", () => {
    expect(isFilled({ locale: "en-US", value: { "en-US": "  " } })).toBe(false)
    expect(
      isFilled({
        locale: "en-US",
        value: {
          "en-US": [
            { id: "0", text: "" },
            { id: "1", text: " " },
          ],
        },
      }),
    ).toBe(false)
    expect(isFilled({ locale: "pl-PL", value: { "en-US": "Title" } })).toBe(false)
  })
})

describe("localeOfPath", () => {
  it("finds the language in a field path, inside lists too", () => {
    expect(localeOfPath("title.pl-PL")).toBe("pl-PL")
    expect(localeOfPath("outcomes.de-DE[2]")).toBe("de-DE")
    expect(localeOfPath("keyMoments[0].label.ja-JP")).toBe("ja-JP")
  })

  it("returns nothing for a path without a language", () => {
    expect(localeOfPath("slug")).toBeUndefined()
  })
})

describe("invalidLocales", () => {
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
    ).toStrictEqual(["de-DE", "uk-UA"])
  })

  it("lists none while the form is valid", () => {
    expect(invalidLocales({ errorMap: {}, fieldMeta: { "title.de-DE": { isBlurred: true } } })).toStrictEqual([])
  })
})

describe("localeStatuses", () => {
  it("rates each language against the fields the default language fills", () => {
    const statuses = localeStatuses({
      invalid: ["fr-FR"],
      values: [
        { "de-DE": "Titel", "en-US": "Title", "pl-PL": "Tytuł" },
        { "en-US": "Summary", "pl-PL": "Opis" },
        { "de-DE": "", "en-US": "" },
      ],
    })

    expect(statuses.map((status) => status.id)).toStrictEqual(I18N.SUPPORTED_LOCALES)
    expect(stateOf({ locale: I18N.DEFAULT_LOCALE, statuses })).toBe(LOCALE_STATE.COMPLETE)
    expect(stateOf({ locale: "pl-PL", statuses })).toBe(LOCALE_STATE.COMPLETE)
    expect(stateOf({ locale: "de-DE", statuses })).toBe(LOCALE_STATE.PARTIAL)
    expect(stateOf({ locale: "ja-JP", statuses })).toBe(LOCALE_STATE.MISSING)
    expect(stateOf({ locale: "fr-FR", statuses })).toBe(LOCALE_STATE.INVALID)
  })

  it("leaves every language missing while the default language is empty", () => {
    const statuses = localeStatuses({ invalid: [], values: [{ "de-DE": "Titel", "en-US": "" }] })

    expect(new Set(statuses.map((status) => status.state))).toStrictEqual(new Set([LOCALE_STATE.MISSING]))
  })
})
