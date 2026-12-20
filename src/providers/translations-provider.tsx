import type { JSX, ReactNode } from "react"

import { useMatches } from "@tanstack/react-router"
import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useNamespaceMessages } from "~/src/hooks/use-namespace-messages"

export const TranslationsProvider = ({ children }: Readonly<{ children: ReactNode }>): JSX.Element => {
  const namespaces = useMatches({
    select: (matches) => [...new Set([...ROOT_NAMESPACES, ...matches.flatMap((match) => match.staticData.namespaces ?? [])])],
    structuralSharing: true,
  })

  const messages = useNamespaceMessages(namespaces)

  return (
    <IntlProvider formats={I18N.FORMATS} locale={getCurrentLocale()} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
      {children}
    </IntlProvider>
  )
}
