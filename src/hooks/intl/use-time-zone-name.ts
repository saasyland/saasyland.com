import { useTimeZone } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

export const useTimeZoneName = (): string => useTimeZone() ?? I18N.DEFAULT_TIMEZONE
