import type { AbstractIntlMessages } from "use-intl"

import type { I18N } from "~/src/integrations/use-intl/i18n.constants"

export interface I18n {
  dateFormat: (typeof I18N.FORMATS.dateTime)[keyof typeof I18N.FORMATS.dateTime]
  formattedAmount: {
    readonly amount: number
    readonly currency?: string
    readonly format?: I18n["numberFormat"]
  }
  formattedDate: {
    readonly format?: I18n["dateFormat"]
    readonly timeZone?: string
    readonly value: Date | number | string
  }
  locale: (typeof I18N.SUPPORTED_LOCALES)[number]
  namespaceMessages: { readonly messages: AbstractIntlMessages; readonly namespace: string }
  numberFormat: (typeof I18N.FORMATS.number)[keyof typeof I18N.FORMATS.number]
}
