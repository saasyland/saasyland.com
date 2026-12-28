import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"

export const getHeaderHref =
  (locale: I18n["locale"]) =>
  ({ hash, to }: (typeof SITE_NAVIGATION.HEADER)[number]): string =>
    [localizePathname({ locale, pathname: to }), hash].filter(Boolean).join("#")
