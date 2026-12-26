import type { JSX, PropsWithChildren } from "react"

import { ScriptOnce, Scripts, useRouter } from "@tanstack/react-router"
import { ThemeScript } from "@wrksz/themes/script"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { PRESS_STYLE } from "~/src/integrations/react-aria/react-aria.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { THEME_COLOR_META } from "~/src/modules/_core/constants/seo"
import { THEME } from "~/src/modules/_core/constants/theme"
import { getLocaleDirection } from "~/src/modules/_core/utils/locale"

import { localeSuggestionScript } from "~/src/lib/browser/locale-suggestion"
import { missingFileRecoveryScript } from "~/src/lib/browser/missing-file-recovery"
import { pageLeavingScript } from "~/src/lib/browser/page-leaving"
import { keyboardPlatformScript } from "~/src/lib/navigation/keyboard-platform"
import { toOpenGraphLocale } from "~/src/lib/seo/seo"

import { DocumentHead } from "~/src/presentation/components/custom/document/document-head"
import { NavigationProgress } from "~/src/presentation/components/custom/document/navigation-progress"

export const RootDocument = ({ children }: PropsWithChildren): JSX.Element => {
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
