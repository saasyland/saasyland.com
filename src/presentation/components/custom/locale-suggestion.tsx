import { type JSX, Suspense, useEffect, useState } from "react"

import { lazyRouteComponent, useRouterState } from "@tanstack/react-router"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname, preferredLocale } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { preloadWhenIdle } from "~/src/lib/idle-preload"
import { isLocaleSuggestionSettled, settleLocaleSuggestion } from "~/src/lib/locale-suggestion"

const LocaleSuggestionCard = lazyRouteComponent(
  () => import("~/src/presentation/components/custom/locale-suggestion-card"),
  "LocaleSuggestionCard",
)

export const LocaleSuggestion = (): JSX.Element | undefined => {
  const pathname = useRouterState({ select: (state) => deLocalizePathname(state.location.pathname) })
  const [suggested, setSuggested] = useState<SupportedLocale>()

  const currentLocale = getCurrentLocale()

  useEffect(
    () =>
      preloadWhenIdle(() => {
        const locale = preferredLocale(navigator.languages)

        if (locale !== undefined && locale !== currentLocale && !isLocaleSuggestionSettled()) {
          setSuggested(locale)
        }
      }),
    [currentLocale],
  )

  if (suggested === undefined) {
    return
  }

  const dismiss = (): void => {
    settleLocaleSuggestion()
    setSuggested(undefined)
  }

  return (
    <Suspense>
      <LocaleSuggestionCard href={localizePathname({ locale: suggested, pathname })} locale={suggested} onDismiss={dismiss} />
    </Suspense>
  )
}
