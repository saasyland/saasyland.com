import { useFormatter, useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"

export const useFormat = () => {
  const { dateTime, list, number, relativeTime } = useFormatter()
  const t = useTranslations("common")

  return {
    currency: ({ amount, currency = DEFAULT_CURRENCY.CODE, format = I18N.FORMATS.number.currency }: I18n["formattedAmount"]) =>
      number(amount, { ...format, currency }),

    date: ({ format, value, ...options }: I18n["formattedDate"]) =>
      format ? dateTime(new Date(value), { ...format, ...options }) : t("dateTime", { value: new Date(value) }),

    list,
    number,
    relativeTime,
  }
}
