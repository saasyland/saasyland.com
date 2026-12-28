import { useTranslations } from "use-intl/react"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const useLocaleList = (): ((locales: readonly I18n["locale"][]) => string) => {
  const t = useTranslations("locales")
  const format = useFormat()

  return (locales) => format.list(locales.map((locale) => t(locale)))
}
