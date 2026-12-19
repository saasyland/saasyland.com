import { useFormatter, useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export const useLocaleList = (): ((locales: readonly SupportedLocale[]) => string) => {
  const t = useTranslations("locales")
  const format = useFormatter()

  return (locales) => format.list(locales.map((locale) => t(locale)))
}
