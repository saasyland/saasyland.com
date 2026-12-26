import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import {
  HEADING_STYLES,
  LABEL_STYLE,
  SENTENCE_ENDINGS,
  headingEndingProblems,
  unpunctuatedEndingProblems,
} from "~/src/lib/translations/heading-punctuation"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../../presentation/styles/globals.css"), "utf8")

const HEADING_PROBLEM = "is a heading of a marketing page, so it ends with “.”, “?”, “!” in en-US"

describe("SENTENCE_ENDINGS", () => {
  it("names the sentence-final marks of every supported locale", () => {
    expect(Object.keys(SENTENCE_ENDINGS).toSorted(codeUnitOrder)).toStrictEqual([...I18N.SUPPORTED_LOCALES].toSorted(codeUnitOrder))
  })

  it("names only type styles that the stylesheet defines", () => {
    expect([...HEADING_STYLES, LABEL_STYLE].filter((style) => !STYLESHEET.includes(`--${style}:`))).toStrictEqual([])
  })
})

describe("headingEndingProblems", () => {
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
    expect(headingEndingProblems({ locale: "en-US", value })).toStrictEqual([])
  })

  it.each([
    "Buy it once",
    "Every lesson comes with {offer}",
    "{count, plural, one {One lesson.} other {# lessons}}",
    "<accent></accent>",
    "",
  ])("fails the heading “%s”", (value) => {
    expect(headingEndingProblems({ locale: "en-US", value })).toStrictEqual([HEADING_PROBLEM])
  })

  it("takes the Japanese marks in ja-JP, never the Latin ones", () => {
    expect(headingEndingProblems({ locale: "ja-JP", value: "買うのは一度だけ。" })).toStrictEqual([])
    expect(headingEndingProblems({ locale: "ja-JP", value: "買うのは一度だけ." })).toStrictEqual([
      "is a heading of a marketing page, so it ends with “。”, “？”, “！” in ja-JP",
    ])
  })
})

describe("unpunctuatedEndingProblems", () => {
  it.each(["Start building", "Changed your mind? Sign up again", "Subscribing…", "Save <percent></percent>"])(
    "passes the label %s",
    (value) => {
      expect(unpunctuatedEndingProblems({ locale: "en-US", value })).toStrictEqual([])
    },
  )

  it.each([
    { locale: "en-US", value: "Start building." },
    { locale: "de-DE", value: "Los geht’s!" },
    { locale: "ja-JP", value: "今すぐ始める。" },
  ] as const)("fails the $locale label “$value”", ({ locale, value }) => {
    const { exclamation, statement } = SENTENCE_ENDINGS[locale]

    expect(unpunctuatedEndingProblems({ locale, value })).toStrictEqual([
      `ends with “${statement}”, “${exclamation}”, which a title, label, link, button or reference heading never does in ${locale}`,
    ])
  })
})
