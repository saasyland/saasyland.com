import type { JSX, PropsWithChildren } from "react"

import { useQuery } from "@tanstack/react-query"
import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const SessionTimeZoneProvider = ({ children }: PropsWithChildren): JSX.Element => {
  const timeZone = useQuery({ ...getCurrentSessionQuery, enabled: false }).data?.user.timezone ?? I18N.DEFAULT_TIMEZONE

  return (
    <IntlProvider locale={getCurrentLocale()} timeZone={timeZone}>
      {children}
    </IntlProvider>
  )
}
