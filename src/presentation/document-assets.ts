import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import globalsCss from "~/src/presentation/styles/globals.css?url"

export const DOCUMENT_STYLESHEET = { href: globalsCss, rel: "stylesheet" }

interface FontPreload {
  readonly as: "font"
  readonly crossOrigin: "anonymous"
  readonly href: string
  readonly rel: "preload"
  readonly type: typeof CONTENT_TYPE.WOFF2
}

const fontPreload = (href: string): FontPreload => ({
  as: "font",
  crossOrigin: "anonymous",
  href,
  rel: "preload",
  type: CONTENT_TYPE.WOFF2,
})

const GEIST_LATIN = fontPreload("/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2")

const GEIST_MONO_LATIN = fontPreload("/fonts/797e433ab948586e-s.0r6juujl39pe6.woff2")

const GEIST_LATIN_EXT = fontPreload("/fonts/7178b3e590c64307-s.p.21jp631_3pja2.woff2")

const GEIST_CYRILLIC = fontPreload("/fonts/8a480f0b521d4e75-s.1qq4vpdcun5oj.woff2")

const LATIN_FONTS: readonly FontPreload[] = [GEIST_LATIN, GEIST_MONO_LATIN]

const LOCALE_FONTS: Partial<Record<SupportedLocale, FontPreload>> = { "pl-PL": GEIST_LATIN_EXT, "uk-UA": GEIST_CYRILLIC }

export const fontPreloads = (locale: SupportedLocale): readonly FontPreload[] => {
  const subset = LOCALE_FONTS[locale]

  return subset === undefined ? LATIN_FONTS : [...LATIN_FONTS, subset]
}
