import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { hasSameTexts, issueContent, issueLocale } from "~/src/modules/newsletter-issue/newsletter-issue.utils"

const POLISH = I18N.SUPPORTED_LOCALE.PL_PL
const GERMAN = I18N.SUPPORTED_LOCALE.DE_DE

const TEXTS = {
  body: { [GERMAN]: "Nur der Text", [I18N.DEFAULT_LOCALE]: "First line\nsecond line\n\n\n  Next paragraph  \n \n", [POLISH]: "Treść" },
  subject: { [I18N.DEFAULT_LOCALE]: "  Issue one  ", [POLISH]: "Numer pierwszy" },
}

describe(issueLocale, () => {
  it("keeps a language whose subject and body are both written", () => {
    expect(issueLocale({ locale: POLISH, texts: TEXTS })).toBe(POLISH)
  })

  it("falls back to the default language when a language misses the subject or the body", () => {
    expect(issueLocale({ locale: GERMAN, texts: TEXTS })).toBe(I18N.DEFAULT_LOCALE)
    expect(issueLocale({ locale: I18N.SUPPORTED_LOCALE.JA_JP, texts: TEXTS })).toBe(I18N.DEFAULT_LOCALE)
  })
})

describe(hasSameTexts, () => {
  it("matches the same texts in another order, and a language left empty with one never written", () => {
    const sent = {
      body: { ...TEXTS.body, [I18N.SUPPORTED_LOCALE.JA_JP]: "" },
      subject: { [POLISH]: TEXTS.subject[POLISH], [I18N.DEFAULT_LOCALE]: TEXTS.subject[I18N.DEFAULT_LOCALE] },
    }

    expect(hasSameTexts({ sent, stored: TEXTS })).toBe(true)
    expect(hasSameTexts({ sent: TEXTS, stored: sent })).toBe(true)
  })

  it.each([
    { change: "a changed subject", sent: { ...TEXTS, subject: { ...TEXTS.subject, [POLISH]: "Numer drugi" } } },
    { change: "an added language", sent: { ...TEXTS, body: { ...TEXTS.body, [I18N.SUPPORTED_LOCALE.JA_JP]: "本文" } } },
    { change: "a removed language", sent: { ...TEXTS, body: { [I18N.DEFAULT_LOCALE]: TEXTS.body[I18N.DEFAULT_LOCALE] } } },
  ])("tells $change apart", ({ sent }) => {
    expect(hasSameTexts({ sent, stored: TEXTS })).toBe(false)
  })
})

describe(issueContent, () => {
  it("returns the language shown with its trimmed subject and its paragraphs", () => {
    expect(issueContent({ locale: GERMAN, texts: TEXTS })).toStrictEqual({
      locale: I18N.DEFAULT_LOCALE,
      paragraphs: [
        { offset: 0, text: "First line\nsecond line" },
        { offset: 27, text: "Next paragraph" },
      ],
      subject: "Issue one",
    })
    expect(issueContent({ locale: POLISH, texts: TEXTS })).toStrictEqual({
      locale: POLISH,
      paragraphs: [{ offset: 0, text: "Treść" }],
      subject: "Numer pierwszy",
    })
  })

  it("returns an empty issue while nothing is written", () => {
    expect(issueContent({ locale: POLISH, texts: { body: {}, subject: {} } })).toStrictEqual({
      locale: I18N.DEFAULT_LOCALE,
      paragraphs: [],
      subject: "",
    })
  })
})
