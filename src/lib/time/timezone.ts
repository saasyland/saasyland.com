import { I18N } from "~/src/integrations/use-intl/i18n.constants"

export const resolveTimezone = (timeZone?: string): string =>
  new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, { timeZone }).resolvedOptions().timeZone
