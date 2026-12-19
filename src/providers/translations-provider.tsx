import type { JSX, ReactNode } from "react"

import { type UseSuspenseQueryResult, useSuspenseQueries } from "@tanstack/react-query"
import { useMatches } from "@tanstack/react-router"
import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { type NamespaceEntry, buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

const combineMessages = (results: readonly UseSuspenseQueryResult<NamespaceEntry>[]) =>
  buildMessageTree(results.map((result) => result.data))

export const TranslationsProvider = ({ children }: Readonly<{ children: ReactNode }>): JSX.Element => {
  const locale = getCurrentLocale()
  const namespaces = useMatches({
    select: (matches) => [...new Set([...ROOT_NAMESPACES, ...matches.flatMap((match) => match.staticData.namespaces ?? [])])],
    structuralSharing: true,
  })

  const messages = useSuspenseQueries({
    combine: combineMessages,
    queries: namespaces.map((namespace) => messagesQueryOptions({ locale, namespace })),
  })

  return (
    <IntlProvider formats={I18N.FORMATS} locale={locale} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
      {children}
    </IntlProvider>
  )
}
