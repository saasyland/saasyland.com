import { useEffect } from "react"

import { Outlet, createRootRouteWithContext, useRouter } from "@tanstack/react-router"

import { AriaProvider } from "~/src/providers/aria-provider"
import { ThemeProvider } from "~/src/providers/theme-provider"

import { ROOT_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SITE_ICON_LINKS } from "~/src/modules/_core/constants/seo"

import { restoreLostPointerDowns } from "~/src/lib/lost-pointer-down"
import { moveFocusAfterNavigation } from "~/src/lib/navigation-focus"
import { documentRobots } from "~/src/lib/seo"
import { listenForStaleBuilds } from "~/src/lib/stale-build"

import { Toaster } from "~/src/presentation/components/shadcn/sonner"

import { AffiliateReferral } from "~/src/presentation/components/custom/affiliate-referral"
import { OfflineBanner } from "~/src/presentation/components/custom/offline-banner"
import { RootDocument } from "~/src/presentation/components/custom/root-document"

import { DOCUMENT_STYLESHEET, fontPreloads } from "~/src/presentation/document-assets"
import type { RouterContext } from "~/src/router"

const VIEWPORT_META = { content: "width=device-width, initial-scale=1", name: "viewport" }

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

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ context }) =>
    preloadNamespaces({ locale: getCurrentLocale(), namespaces: ROOT_NAMESPACES, queryClient: context.queryClient }),

  component: RootComponent,

  head: ({ matches }) => ({
    links: [DOCUMENT_STYLESHEET, ...fontPreloads(getCurrentLocale()), ...SITE_ICON_LINKS],
    meta: [
      VIEWPORT_META,
      { content: documentRobots({ mode: import.meta.env.MODE, pathnames: matches.map(({ pathname }) => pathname) }), name: "robots" },
    ],
  }),

  shellComponent: RootDocument,
})
