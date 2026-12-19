import { I18N } from "~/src/integrations/use-intl/i18n.config"

export const EMAIL_DATE_TIME_FORMAT = { ...I18N.FORMATS.dateTime.calendarDate, ...I18N.FORMATS.dateTime.time }
