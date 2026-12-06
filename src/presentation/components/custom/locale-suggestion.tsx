import { type JSX, Suspense, useEffect, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useRouterState } from "@tanstack/react-router"
import { ArrowRight, Languages, X } from "lucide-react"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { deLocalizePathname, localizePathname, preferredLocale } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { cn } from "~/src/lib/cn"
import { preloadWhenIdle } from "~/src/lib/idle-preload"
import { isLocaleSuggestionSettled, settleLocaleSuggestion } from "~/src/lib/locale-suggestion"

import { Button, buttonVariants } from "~/src/presentation/components/shadcn/button"

import type suggestionMessages from "~/messages/en-US/locale-suggestion.json"

const NAMESPACE = "locale-suggestion"

const loadSuggestion = async (locale: SupportedLocale) => {
  const messages = await loadNamespace<typeof suggestionMessages>({ locale, namespace: NAMESPACE })
  const t = createTranslator({ locale, messages })

  return { close: t("close"), label: t("label"), message: t("message"), switch: t("switch") }
}

interface LocaleSuggestionCardProps {
  readonly href: string
  readonly locale: SupportedLocale
  readonly onDismiss: () => void
}

const LocaleSuggestionCard = ({ href, locale, onDismiss }: LocaleSuggestionCardProps): JSX.Element => {
  const { data: copy } = useSuspenseQuery({
    queryFn: () => loadSuggestion(locale),
    queryKey: [NAMESPACE, locale],
    staleTime: Infinity,
  })

  return (
    <aside
      aria-label={copy.label}
      className="fixed right-18 bottom-4 left-4 z-30 flex items-start gap-3 rounded-lg border border-border bg-card p-4 shadow-lg transition-[opacity,translate] duration-300 ease-exp motion-reduce:transition-none sm:left-auto sm:w-sm md:right-20 md:bottom-6 starting:translate-y-2 starting:opacity-0"
      lang={locale}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onDismiss()
        }
      }}
    >
      <span aria-hidden className="flex h-lh shrink-0 items-center text-body-sm text-ring">
        <Languages className="size-4" strokeWidth={1.5} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body-sm text-pretty text-foreground">{copy.message}</p>
        <a className={cn(buttonVariants({ size: "sm" }), "mt-3")} href={href} hrefLang={locale} onClick={settleLocaleSuggestion}>
          {copy.switch}
          <ArrowRight aria-hidden data-icon="inline-end" />
        </a>
      </div>
      <Button aria-label={copy.close} className="-mt-1 -mr-1 text-muted-foreground" onPress={onDismiss} size="icon-sm" variant="ghost">
        <X aria-hidden className="size-3.5" />
      </Button>
    </aside>
  )
}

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
