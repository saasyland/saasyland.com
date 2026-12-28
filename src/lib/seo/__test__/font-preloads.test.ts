import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FONTS } from "~/src/modules/_core/constants/fonts"
import { HTTP } from "~/src/modules/_core/constants/http"

import { fontPreloads } from "~/src/lib/seo/font-preloads"

const LATIN_FONTS = [FONTS.FILES.GEIST_LATIN, FONTS.FILES.GEIST_MONO_LATIN]

describe(fontPreloads, () => {
  it("preloads each font file as an anonymous WOFF2 request, the one the stylesheet makes", () => {
    expect(fontPreloads(I18N.DEFAULT_LOCALE)).toStrictEqual(
      LATIN_FONTS.map((href) => ({ as: "font", crossOrigin: "anonymous", href, rel: "preload", type: HTTP.CONTENT_TYPE.WOFF2 })),
    )
  })

  it("starts with the Latin files in every locale and adds the subset its alphabet needs", () => {
    const files = I18N.SUPPORTED_LOCALES.map((locale) => [locale, fontPreloads(locale).map(({ href }) => href)])

    expect(Object.fromEntries(files)).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.DE_DE]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.EN_US]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.ES_ES]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.FR_FR]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.IT_IT]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.JA_JP]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.PL_PL]: [...LATIN_FONTS, FONTS.FILES.GEIST_LATIN_EXT],
      [I18N.SUPPORTED_LOCALE.PT_BR]: LATIN_FONTS,
      [I18N.SUPPORTED_LOCALE.UK_UA]: [...LATIN_FONTS, FONTS.FILES.GEIST_CYRILLIC],
    })
  })

  it("names only files that the site serves and the stylesheet declares", () => {
    const stylesheet = readFileSync("src/presentation/styles/fonts.css", "utf8")

    expect(Object.values(FONTS.FILES).filter((file) => !existsSync(`public${file}`))).toStrictEqual([])
    expect(Object.values(FONTS.FILES).filter((file) => !stylesheet.includes(file))).toStrictEqual([])
  })
})
