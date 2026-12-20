import { LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export const FONT_FILES = {
  GEIST_CYRILLIC: "/fonts/8a480f0b521d4e75-s.1qq4vpdcun5oj.woff2",
  GEIST_LATIN: "/fonts/caa3a2e1cccd8315-s.p.0wgildi0cnwt9.woff2",
  GEIST_LATIN_EXT: "/fonts/7178b3e590c64307-s.p.21jp631_3pja2.woff2",
  GEIST_MONO_LATIN: "/fonts/797e433ab948586e-s.0r6juujl39pe6.woff2",
} as const

const LATIN_FONTS = [FONT_FILES.GEIST_LATIN, FONT_FILES.GEIST_MONO_LATIN] as const

export const LOCALE_FONTS: Record<SupportedLocale, readonly string[]> = {
  [LOCALE.DE_DE]: LATIN_FONTS,
  [LOCALE.EN_US]: LATIN_FONTS,
  [LOCALE.ES_ES]: LATIN_FONTS,
  [LOCALE.FR_FR]: LATIN_FONTS,
  [LOCALE.IT_IT]: LATIN_FONTS,
  [LOCALE.JA_JP]: LATIN_FONTS,
  [LOCALE.PL_PL]: [...LATIN_FONTS, FONT_FILES.GEIST_LATIN_EXT],
  [LOCALE.PT_BR]: LATIN_FONTS,
  [LOCALE.UK_UA]: [...LATIN_FONTS, FONT_FILES.GEIST_CYRILLIC],
}
