import { useMatches } from "@tanstack/react-router"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

export const usePageTimeZone = (): string => {
  const signedInTimeZone = useMatches({ select: (matches) => matches.map(({ context }) => context.timeZone).find(Boolean) })

  return signedInTimeZone ?? I18N.DEFAULT_TIMEZONE
}
