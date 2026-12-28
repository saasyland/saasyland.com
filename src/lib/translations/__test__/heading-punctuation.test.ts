import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { headingEndingProblems, unpunctuatedEndingProblems } from "~/src/lib/translations/heading-punctuation"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../../presentation/styles/globals.css"), "utf8")

const HEADING_PROBLEM = "is a heading of a marketing page, so it ends with “.”, “?”, “!” in en-US"

describe("the sentence endings", () => {
  it("names the sentence-final marks of every supported locale", () => {
    expect(Object.keys(TRANSLATIONS.SENTENCE_ENDINGS).toSorted(codeUnitOrder)).toStrictEqual(
      [...I18N.SUPPORTED_LOCALES].toSorted(codeUnitOrder),
    )
  })

  it("names only type styles that the stylesheet defines", () => {
    expect([...TRANSLATIONS.HEADING_STYLES, TRANSLATIONS.LABEL_STYLE].filter((style) => !STYLESHEET.includes(`--${style}:`))).toStrictEqual(
      [],
    )
  })
})

describe(headingEndingProblems, () => {
  it.each([
    "Buy it once.",
    "Leave the build log?",
    "Ship it!",
    "The SaaS foundation <accent>your AI agent can’t break</accent>.",
    "<line>Your agent writes.</line> <line>The checks decide.</line>",
    "Every lesson comes with {offer}.",
    "Say “ready.”",
    "“<accent>Ready.</accent>”",
    "{count, plural, one {One lesson.} other {# lessons.}}",
    "{generation, select, available {Today.} other {Soon.}}",
  ])("passes the heading %s", (value) => {
    expect(headingEndingProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, value })).toStrictEqual([])
  })

  it.each([
    "Buy it once",
    "Every lesson comes with {offer}",
    "{count, plural, one {One lesson.} other {# lessons}}",
    "<accent></accent>",
    "",
  ])("fails the heading “%s”", (value) => {
    expect(headingEndingProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, value })).toStrictEqual([HEADING_PROBLEM])
  })

  it("takes the Japanese marks in ja-JP, never the Latin ones", () => {
    expect(headingEndingProblems({ locale: I18N.SUPPORTED_LOCALE.JA_JP, value: "買うのは一度だけ。" })).toStrictEqual([])
    expect(headingEndingProblems({ locale: I18N.SUPPORTED_LOCALE.JA_JP, value: "買うのは一度だけ." })).toStrictEqual([
      "is a heading of a marketing page, so it ends with “。”, “？”, “！” in ja-JP",
    ])
  })
})

describe(unpunctuatedEndingProblems, () => {
  it.each(["Start building", "Changed your mind? Sign up again", "Subscribing…", "Save <percent></percent>"])(
    "passes the label %s",
    (value) => {
      expect(unpunctuatedEndingProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, value })).toStrictEqual([])
    },
  )

  it.each([
    { locale: I18N.SUPPORTED_LOCALE.EN_US, value: "Start building." },
    { locale: I18N.SUPPORTED_LOCALE.DE_DE, value: "Los geht’s!" },
    { locale: I18N.SUPPORTED_LOCALE.JA_JP, value: "今すぐ始める。" },
  ] as const)("fails the $locale label “$value”", ({ locale, value }) => {
    const { exclamation, statement } = TRANSLATIONS.SENTENCE_ENDINGS[locale]

    expect(unpunctuatedEndingProblems({ locale, value })).toStrictEqual([
      `ends with “${statement}”, “${exclamation}”, which a title, label, link, button or reference heading never does in ${locale}`,
    ])
  })
})
