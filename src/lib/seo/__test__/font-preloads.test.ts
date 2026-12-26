import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { FONT_FILES } from "~/src/modules/_core/constants/fonts"

import { fontPreloads } from "~/src/lib/seo/font-preloads"

const LATIN_FONTS = [FONT_FILES.GEIST_LATIN, FONT_FILES.GEIST_MONO_LATIN]

describe("fontPreloads", () => {
  it("preloads each font file as an anonymous WOFF2 request, the one the stylesheet makes", () => {
    expect(fontPreloads(I18N.DEFAULT_LOCALE)).toStrictEqual(
      LATIN_FONTS.map((href) => ({ as: "font", crossOrigin: "anonymous", href, rel: "preload", type: CONTENT_TYPE.WOFF2 })),
    )
  })

  it("starts with the Latin files in every locale and adds the subset its alphabet needs", () => {
    const files = I18N.SUPPORTED_LOCALES.map((locale) => [locale, fontPreloads(locale).map(({ href }) => href)])

    expect(Object.fromEntries(files)).toStrictEqual({
      "de-DE": LATIN_FONTS,
      "en-US": LATIN_FONTS,
      "es-ES": LATIN_FONTS,
      "fr-FR": LATIN_FONTS,
      "it-IT": LATIN_FONTS,
      "ja-JP": LATIN_FONTS,
      "pl-PL": [...LATIN_FONTS, FONT_FILES.GEIST_LATIN_EXT],
      "pt-BR": LATIN_FONTS,
      "uk-UA": [...LATIN_FONTS, FONT_FILES.GEIST_CYRILLIC],
    })
  })

  it("names only files that the site serves and the stylesheet declares", () => {
    const stylesheet = readFileSync("src/presentation/styles/fonts.css", "utf8")

    expect(Object.values(FONT_FILES).filter((file) => !existsSync(`public${file}`))).toStrictEqual([])
    expect(Object.values(FONT_FILES).filter((file) => !stylesheet.includes(file))).toStrictEqual([])
  })
})
