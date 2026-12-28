import { Outlet, createRootRouteWithContext } from "@tanstack/react-router"

import { AriaProvider } from "~/src/providers/aria-provider"
import { ThemeProvider } from "~/src/providers/theme-provider"

import type { Router } from "~/src/integrations/tanstack-router/router.types"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { pageNamespaces, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"

import { attemptAsync } from "~/src/lib/errors/result"
import { fontPreloads } from "~/src/lib/seo/font-preloads"
import { documentRobots } from "~/src/lib/seo/seo"

import { Toaster } from "~/src/presentation/components/shadcn/sonner"

import { AffiliateReferral } from "~/src/presentation/components/custom/affiliates/affiliate-referral"
import { OfflineBanner } from "~/src/presentation/components/custom/document/offline-banner"
import { RootDocument } from "~/src/presentation/components/custom/document/root-document"

import globalsCss from "~/src/presentation/styles/globals.css?url"

const VIEWPORT_META = { content: "width=device-width, initial-scale=1", name: "viewport" }

const RootComponent = () => (
  <AriaProvider>
    <OfflineBanner />
    <AffiliateReferral />
    <Outlet />
    <ThemeProvider>
      <Toaster />
    </ThemeProvider>
  </AriaProvider>
)

export const Route = createRootRouteWithContext<Router["context"]>()({
  beforeLoad: ({ context, matches }) => {
    void attemptAsync(() =>
      preloadNamespaces({ locale: getCurrentLocale(), namespaces: pageNamespaces(matches), queryClient: context.queryClient }),
    )
  },

  component: RootComponent,

  head: async ({ match, matches }) => {
    await preloadNamespaces({ locale: getCurrentLocale(), namespaces: pageNamespaces(matches), queryClient: match.context.queryClient })

    return {
      links: [{ href: globalsCss, rel: "stylesheet" }, ...fontPreloads(getCurrentLocale()), ...SITE_ICONS.LINKS],
      meta: [
        VIEWPORT_META,
        { content: documentRobots({ mode: import.meta.env.MODE, pathnames: matches.map(({ pathname }) => pathname) }), name: "robots" },
      ],
    }
  },

  shellComponent: RootDocument,
})
