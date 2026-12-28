import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { ArrowRight, Languages, X } from "lucide-react"
import { createTranslator } from "use-intl"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { dismissLocaleSuggestion, dismissOnEscape, settleLocaleSuggestion } from "~/src/lib/browser/locale-suggestion"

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

const MESSAGES: Record<I18n["locale"], typeof englishMessages> = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: germanMessages,
  [I18N.SUPPORTED_LOCALE.EN_US]: englishMessages,
  [I18N.SUPPORTED_LOCALE.ES_ES]: spanishMessages,
  [I18N.SUPPORTED_LOCALE.FR_FR]: frenchMessages,
  [I18N.SUPPORTED_LOCALE.IT_IT]: italianMessages,
  [I18N.SUPPORTED_LOCALE.JA_JP]: japaneseMessages,
  [I18N.SUPPORTED_LOCALE.PL_PL]: polishMessages,
  [I18N.SUPPORTED_LOCALE.PT_BR]: portugueseMessages,
  [I18N.SUPPORTED_LOCALE.UK_UA]: ukrainianMessages,
}

const SHOWN_WHEN_SUGGESTED: Record<I18n["locale"], string> = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: "[html[data-locale-suggestion=de-DE]_&]:flex",
  [I18N.SUPPORTED_LOCALE.EN_US]: "[html[data-locale-suggestion=en-US]_&]:flex",
  [I18N.SUPPORTED_LOCALE.ES_ES]: "[html[data-locale-suggestion=es-ES]_&]:flex",
  [I18N.SUPPORTED_LOCALE.FR_FR]: "[html[data-locale-suggestion=fr-FR]_&]:flex",
  [I18N.SUPPORTED_LOCALE.IT_IT]: "[html[data-locale-suggestion=it-IT]_&]:flex",
  [I18N.SUPPORTED_LOCALE.JA_JP]: "[html[data-locale-suggestion=ja-JP]_&]:flex",
  [I18N.SUPPORTED_LOCALE.PL_PL]: "[html[data-locale-suggestion=pl-PL]_&]:flex",
  [I18N.SUPPORTED_LOCALE.PT_BR]: "[html[data-locale-suggestion=pt-BR]_&]:flex",
  [I18N.SUPPORTED_LOCALE.UK_UA]: "[html[data-locale-suggestion=uk-UA]_&]:flex",
}

const SUGGESTIONS = I18N.SUPPORTED_LOCALES.map((locale) => {
  const t = createTranslator({ locale, messages: MESSAGES[locale] })

  return { close: t("close"), label: t("label"), locale, message: t("message"), switch: t("switch") }
})

export const LocaleSuggestion = (): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })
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
            "mx-auto hidden h-full w-full max-w-site items-center justify-between gap-3 px-6 md:px-10",
            SHOWN_WHEN_SUGGESTED[suggestion.locale],
          )}
          key={suggestion.locale}
          lang={suggestion.locale}
        >
          <p className="flex min-w-0 items-center gap-2 text-body-sm">
            <Languages aria-hidden className="size-3.5 shrink-0 text-ring" />
            <span className="truncate text-muted-foreground max-md:hidden">{suggestion.message}</span>
            <a
              className="group inline-flex items-center gap-1 rounded-sm font-medium whitespace-nowrap text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={localizePathname({ locale: suggestion.locale, pathname })}
              hrefLang={suggestion.locale}
              onClick={settleLocaleSuggestion}
              onKeyDown={dismissOnEscape}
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
            className="text-muted-foreground max-lg:w-11 lg:-mr-1.75"
            onKeyDown={dismissOnEscape}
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
