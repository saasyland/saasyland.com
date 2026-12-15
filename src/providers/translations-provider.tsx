import { type JSX, type ReactNode, useMemo } from "react"

import { useSuspenseQueries } from "@tanstack/react-query"
import { useMatches } from "@tanstack/react-router"
import { IntlProvider } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useSessionTimeZone } from "~/src/hooks/use-session-time-zone"

const TIME_ZONE_HOOKS: readonly (() => string)[] = [useSessionTimeZone]

const [useTimeZone = (): string => I18N.DEFAULT_TIMEZONE] = TIME_ZONE_HOOKS

export const TranslationsProvider = ({ children }: Readonly<{ children: ReactNode }>): JSX.Element => {
  const locale = getCurrentLocale()
  const matches = useMatches()
  const timeZone = useTimeZone()

  const namespaces = useMemo(
    () => [...new Set([...ROOT_NAMESPACES, ...matches.flatMap((match) => match.staticData.namespaces ?? [])])],
    [matches],
  )

  const messages = useSuspenseQueries({
    combine: (results) => buildMessageTree(results.map((result) => result.data)),
    queries: namespaces.map((namespace) => messagesQueryOptions({ locale, namespace })),
  })

  return (
    <IntlProvider formats={I18N.FORMATS} locale={locale} messages={messages} timeZone={timeZone}>
      {children}
    </IntlProvider>
  )
}
