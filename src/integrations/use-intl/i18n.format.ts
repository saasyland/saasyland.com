import { createFormatter } from "use-intl"

import { I18N } from "./i18n.constants.ts"
import type { I18n } from "./i18n.types.ts"

export const formatterFor = (locale: I18n["locale"]): ReturnType<typeof createFormatter> =>
  createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
