import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export const FONT_FILES = {
  GEIST_CYRILLIC: "/fonts/8a480f0b521d4e75-s.1qq4vpdcun5oj.woff2",
  GEIST_LATIN: "/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2",
  GEIST_LATIN_EXT: "/fonts/7178b3e590c64307-s.p.21jp631_3pja2.woff2",
  GEIST_MONO_LATIN: "/fonts/797e433ab948586e-s.0r6juujl39pe6.woff2",
} as const

const LATIN_FONTS = [FONT_FILES.GEIST_LATIN, FONT_FILES.GEIST_MONO_LATIN] as const

export const LOCALE_FONTS: Record<SupportedLocale, readonly string[]> = {
  "de-DE": LATIN_FONTS,
  "en-US": LATIN_FONTS,
  "es-ES": LATIN_FONTS,
  "fr-FR": LATIN_FONTS,
  "it-IT": LATIN_FONTS,
  "ja-JP": LATIN_FONTS,
  "pl-PL": [...LATIN_FONTS, FONT_FILES.GEIST_LATIN_EXT],
  "pt-BR": LATIN_FONTS,
  "uk-UA": [...LATIN_FONTS, FONT_FILES.GEIST_CYRILLIC],
}
