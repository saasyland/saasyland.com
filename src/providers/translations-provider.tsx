import type { JSX, PropsWithChildren } from "react"

import { useMatches } from "@tanstack/react-router"
import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { pageNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { useNamespaceMessages } from "~/src/hooks/intl/use-namespace-messages"

export const TranslationsProvider = ({ children }: PropsWithChildren): JSX.Element => {
  const messages = useNamespaceMessages(useMatches({ select: pageNamespaces, structuralSharing: true }))
  const signedInTimeZone = useMatches({ select: (matches) => matches.map(({ context }) => context.timeZone).find(Boolean) })

  return (
    <IntlProvider
      formats={I18N.FORMATS}
      locale={getCurrentLocale()}
      messages={messages}
      timeZone={signedInTimeZone ?? I18N.DEFAULT_TIMEZONE}
    >
      {children}
    </IntlProvider>
  )
}
