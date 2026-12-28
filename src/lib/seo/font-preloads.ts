import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FONTS } from "~/src/modules/_core/constants/fonts"
import { HTTP } from "~/src/modules/_core/constants/http"

export const fontPreloads = (
  locale: I18n["locale"],
): readonly {
  readonly as: "font"
  readonly crossOrigin: "anonymous"
  readonly href: string
  readonly rel: "preload"
  readonly type: typeof HTTP.CONTENT_TYPE.WOFF2
}[] =>
  FONTS.LOCALE_FONTS[locale].map((href) => ({ as: "font", crossOrigin: "anonymous", href, rel: "preload", type: HTTP.CONTENT_TYPE.WOFF2 }))
