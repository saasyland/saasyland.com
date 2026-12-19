import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { LOCALE_FONTS } from "~/src/modules/_core/constants/fonts"

interface FontPreload {
  readonly as: "font"
  readonly crossOrigin: "anonymous"
  readonly href: string
  readonly rel: "preload"
  readonly type: typeof CONTENT_TYPE.WOFF2
}

export const fontPreloads = (locale: SupportedLocale): readonly FontPreload[] =>
  LOCALE_FONTS[locale].map((href) => ({ as: "font", crossOrigin: "anonymous", href, rel: "preload", type: CONTENT_TYPE.WOFF2 }))
