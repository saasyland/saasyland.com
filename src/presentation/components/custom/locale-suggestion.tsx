import type { JSX, KeyboardEvent } from "react"

import { useRouterState } from "@tanstack/react-router"
import { ArrowRight, Languages, X } from "lucide-react"
import { createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { cn } from "~/src/lib/cn"
import { dismissLocaleSuggestion, settleLocaleSuggestion } from "~/src/lib/locale-suggestion"

import { Button } from "~/src/presentation/components/shadcn/button"

import germanMessages from "~/messages/de-DE/locale-suggestion.json"
import englishMessages from "~/messages/en-US/locale-suggestion.json"
import spanishMessages from "~/messages/es-ES/locale-suggestion.json"
import frenchMessages from "~/messages/fr-FR/locale-suggestion.json"
import italianMessages from "~/messages/it-IT/locale-suggestion.json"
import japaneseMessages from "~/messages/ja-JP/locale-suggestion.json"
import polishMessages from "~/messages/pl-PL/locale-suggestion.json"
import portugueseMessages from "~/messages/pt-BR/locale-suggestion.json"
import ukrainianMessages from "~/messages/uk-UA/locale-suggestion.json"

const NAMESPACE = "locale-suggestion"

const MESSAGES: Record<SupportedLocale, typeof englishMessages> = {
  "de-DE": germanMessages,
  "en-US": englishMessages,
  "es-ES": spanishMessages,
  "fr-FR": frenchMessages,
  "it-IT": italianMessages,
  "ja-JP": japaneseMessages,
  "pl-PL": polishMessages,
  "pt-BR": portugueseMessages,
  "uk-UA": ukrainianMessages,
}

const SHOWN_WHEN_SUGGESTED: Record<SupportedLocale, string> = {
  "de-DE": "[html[data-locale-suggestion=de-DE]_&]:flex",
  "en-US": "[html[data-locale-suggestion=en-US]_&]:flex",
  "es-ES": "[html[data-locale-suggestion=es-ES]_&]:flex",
  "fr-FR": "[html[data-locale-suggestion=fr-FR]_&]:flex",
  "it-IT": "[html[data-locale-suggestion=it-IT]_&]:flex",
  "ja-JP": "[html[data-locale-suggestion=ja-JP]_&]:flex",
  "pl-PL": "[html[data-locale-suggestion=pl-PL]_&]:flex",
  "pt-BR": "[html[data-locale-suggestion=pt-BR]_&]:flex",
  "uk-UA": "[html[data-locale-suggestion=uk-UA]_&]:flex",
}

const SUGGESTIONS = I18N.SUPPORTED_LOCALES.map((locale) => {
  const t = createTranslator({ locale, messages: { [NAMESPACE]: MESSAGES[locale] }, namespace: NAMESPACE })

  return { close: t("close"), label: t("label"), locale, message: t("message"), switch: t("switch") }
})

const dismissOnEscape = (event: KeyboardEvent): void => {
  if (event.key === "Escape") {
    dismissLocaleSuggestion()
  }
}

export const LocaleSuggestion = (): JSX.Element => {
  const pathname = useRouterState({ select: (state) => deLocalizePathname(state.location.pathname) })
  const currentLocale = getCurrentLocale()

  return (
    <div
      className="fixed inset-x-0 top-0 z-40 hidden h-locale-banner border-b border-border bg-card [html[data-locale-suggestion]_&]:block"
      data-nosnippet
    >
      {SUGGESTIONS.filter(({ locale }) => locale !== currentLocale).map((suggestion) => (
        <aside
          aria-label={suggestion.label}
          className={cn(
            "relative mx-auto hidden h-full w-full max-w-site items-center justify-center px-14 md:px-16",
            SHOWN_WHEN_SUGGESTED[suggestion.locale],
          )}
          key={suggestion.locale}
          lang={suggestion.locale}
          onKeyDown={dismissOnEscape}
        >
          <p className="flex min-w-0 items-center gap-2 text-body-sm">
            <Languages aria-hidden className="size-3.5 shrink-0 text-ring" />
            <span className="truncate text-muted-foreground max-md:hidden">{suggestion.message}</span>
            <a
              className="group inline-flex items-center gap-1 rounded-sm font-medium whitespace-nowrap text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={localizePathname({ locale: suggestion.locale, pathname })}
              hrefLang={suggestion.locale}
              onClick={settleLocaleSuggestion}
            >
              {suggestion.switch}
              <ArrowRight
                aria-hidden
                className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </a>
          </p>
          <Button
            aria-label={suggestion.close}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground max-lg:w-11 md:right-8"
            onPress={dismissLocaleSuggestion}
            size="icon-sm"
            variant="ghost"
          >
            <X aria-hidden className="size-3.5" />
          </Button>
        </aside>
      ))}
    </div>
  )
}
