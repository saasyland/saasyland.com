import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

import { headingPunctuationProblems, roleOf } from "~/src/lib/translations/rendered-headings"

describe(roleOf, () => {
  it("takes the nearest heading or label and counts a link or button only when neither is around it", () => {
    expect(
      roleOf([
        { classes: [], name: "Link" },
        { classes: ["text-title"], name: "h3" },
      ]),
    ).toBe(TRANSLATIONS.RENDER_ROLE.HEADING)
    expect(roleOf([{ classes: ["text-label", "uppercase"], name: "h3" }])).toBe(TRANSLATIONS.RENDER_ROLE.LABEL)
    expect(roleOf([{ classes: ["text-headline-support"], name: "dd" }])).toBe(TRANSLATIONS.RENDER_ROLE.TEXT)
    expect(roleOf([{ classes: ["text-display-gate"], name: "p" }])).toBe(TRANSLATIONS.RENDER_ROLE.HEADING)
    expect(
      roleOf([
        { classes: [], name: "span" },
        { classes: [], name: "button" },
      ]),
    ).toBe(TRANSLATIONS.RENDER_ROLE.LABEL)
    expect(roleOf([{ classes: ["text-body"], name: "p" }])).toBe(TRANSLATIONS.RENDER_ROLE.TEXT)
  })
})

describe(headingPunctuationProblems, () => {
  const where = "src/page.tsx:1"
  const messages = new Map([
    [
      I18N.SUPPORTED_LOCALE.EN_US,
      {
        blog: { title: "Notes from the build." },
        landing: { cta: "Start building.", metadata: { title: "SaaSy Land." }, tier: { name: "Core" }, title: "Buy it once" },
      },
    ],
    [
      I18N.SUPPORTED_LOCALE.JA_JP,
      {
        blog: { title: "ビルドに関するメモ" },
        landing: { cta: "始める", metadata: { title: "SaaSy Land" }, tier: { name: "Core" }, title: "買うのは一度だけ" },
      },
    ],
  ] as const)

  it("reads a key that a locale lacks, that names a group or that goes below a message as an empty message, which lacks the ending", () => {
    expect(
      headingPunctuationProblems({
        keys: [],
        messages,
        rendered: [
          { key: "landing.missing", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
          { key: "landing.tier", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
          { key: "landing.title.short", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
        ],
      }),
    ).toStrictEqual(
      [
        { endings: "“.”, “?”, “!”", locale: I18N.SUPPORTED_LOCALE.EN_US },
        { endings: "“。”, “？”, “！”", locale: I18N.SUPPORTED_LOCALE.JA_JP },
      ].flatMap(({ endings, locale }) =>
        ["landing.missing", "landing.tier", "landing.title.short"].map(
          (key) => `  ${locale}/${key} (${where}): is a heading of a marketing page, so it ends with ${endings} in ${locale}`,
        ),
      ),
    )
  })

  it("asks a marketing heading for a sentence ending and every other title, label or reference heading for none", () => {
    expect(
      headingPunctuationProblems({
        keys: ["blog.title", "landing.cta", "landing.metadata.title", "landing.tier.name", "landing.title"],
        messages,
        rendered: [
          { key: "landing.title", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
          { key: "landing.tier.name", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
          { key: "landing.cta", kind: TRANSLATIONS.PAGE_KIND.MARKETING, role: TRANSLATIONS.RENDER_ROLE.LABEL, where },
          { key: "blog.title", kind: TRANSLATIONS.PAGE_KIND.REFERENCE, role: TRANSLATIONS.RENDER_ROLE.HEADING, where },
        ],
      }),
    ).toStrictEqual([
      `  en-US/landing.title (${where}): is a heading of a marketing page, so it ends with “.”, “?”, “!” in en-US`,
      `  en-US/landing.cta (${where}): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US`,
      `  en-US/blog.title (${where}): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US`,
      "  en-US/landing.metadata.title (page title): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US",
      `  ja-JP/landing.title (${where}): is a heading of a marketing page, so it ends with “。”, “？”, “！” in ja-JP`,
    ])
  })
})
