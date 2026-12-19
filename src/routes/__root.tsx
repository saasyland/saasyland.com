import { type ReactNode, useEffect } from "react"

import { Outlet, ScriptOnce, Scripts, createRootRouteWithContext, useRouter } from "@tanstack/react-router"
import { ThemeScript } from "@wrksz/themes/script"

import { missingFileRecoveryScript } from "~/src/platform/missing-file-recovery"
import { pageLeavingScript } from "~/src/platform/page-leaving"

import { AriaProvider } from "~/src/providers/aria-provider"
import { ThemeProvider } from "~/src/providers/theme-provider"
import { TranslationsProvider } from "~/src/providers/translations-provider"

import { PRESS_STYLE } from "~/src/integrations/react-aria/react-aria.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SITE_ICON_LINKS, THEME_COLOR_META } from "~/src/modules/_core/constants/seo"
import { getLocaleDirection } from "~/src/modules/_core/utils/locale"

import { THEME } from "~/src/presentation/theme"

import { keyboardPlatformScript } from "~/src/lib/keyboard-platform"
import { localeSuggestionScript } from "~/src/lib/locale-suggestion"
import { restoreLostPointerDowns } from "~/src/lib/lost-pointer-down"
import { moveFocusAfterNavigation } from "~/src/lib/navigation-focus"
import { documentRobots, toOpenGraphLocale } from "~/src/lib/seo"
import { listenForStaleBuilds } from "~/src/lib/stale-build"

import { Toaster } from "~/src/presentation/components/shadcn/sonner"

import { AffiliateReferral } from "~/src/presentation/components/custom/affiliate-referral"
import { DocumentHead } from "~/src/presentation/components/custom/document-head"
import { NavigationProgress } from "~/src/presentation/components/custom/navigation-progress"
import { OfflineBanner } from "~/src/presentation/components/custom/offline-banner"

import { DOCUMENT_STYLESHEET, fontPreloads } from "~/src/presentation/document-assets"
import type { RouterContext } from "~/src/router"

const RootComponent = () => {
  const router = useRouter()

  useEffect(listenForStaleBuilds, [])
  useEffect(restoreLostPointerDowns, [])
  useEffect(() => moveFocusAfterNavigation(router), [router])

  return (
    <AriaProvider>
      <OfflineBanner />
      <AffiliateReferral />
      <Outlet />
      <ThemeProvider>
        <Toaster />
      </ThemeProvider>
    </AriaProvider>
  )
}

const RootDocument = ({ children }: Readonly<{ children: ReactNode }>) => {
  const locale = getCurrentLocale()
  const { ssr } = useRouter().options

  return (
    <html lang={locale} dir={getLocaleDirection(locale)} className="h-full bg-background text-foreground" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <ScriptOnce>{import.meta.env.SSR ? pageLeavingScript() : ""}</ScriptOnce>
        <ScriptOnce>{import.meta.env.SSR ? missingFileRecoveryScript() : ""}</ScriptOnce>
        <ScriptOnce>{import.meta.env.SSR ? localeSuggestionScript() : ""}</ScriptOnce>
        <ScriptOnce>{import.meta.env.SSR ? keyboardPlatformScript() : ""}</ScriptOnce>
        <ThemeScript {...ssr} defaultTheme={THEME.DEFAULT_THEME} storage="cookie" storageKey={THEME.COOKIE_NAME} />
        <style id={PRESS_STYLE.id}>{PRESS_STYLE.css}</style>
        <DocumentHead />
        {THEME_COLOR_META.map(({ content, media, name }) => (
          <meta content={content} key={media} media={media} name={name} />
        ))}
        {I18N.SUPPORTED_LOCALES.filter((supported) => supported !== locale).map((alternate) => (
          <meta content={toOpenGraphLocale(alternate)} key={alternate} property="og:locale:alternate" />
        ))}
      </head>
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <NavigationProgress />
        <TranslationsProvider>{children}</TranslationsProvider>
        <Scripts />
      </body>
    </html>
  )
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ context }) =>
    preloadNamespaces({ locale: getCurrentLocale(), namespaces: ROOT_NAMESPACES, queryClient: context.queryClient }),

  component: RootComponent,

  head: ({ matches }) => ({
    links: [DOCUMENT_STYLESHEET, ...fontPreloads(getCurrentLocale()), ...SITE_ICON_LINKS],
    meta: [
      { content: "width=device-width, initial-scale=1", name: "viewport" },
      { content: documentRobots({ mode: import.meta.env.MODE, pathnames: matches.map(({ pathname }) => pathname) }), name: "robots" },
    ],
  }),

  shellComponent: RootDocument,
})
