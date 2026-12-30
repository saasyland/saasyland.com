import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query"
import { type RegisteredRouter, createRouter } from "@tanstack/react-router"
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query"
import { getGlobalStartContext } from "@tanstack/react-start"

import { recheckRefusedSession, recordUserDataOwner, rerouteRevalidatedSession } from "~/src/integrations/better-auth/auth.routes"
import { QUERY } from "~/src/integrations/tanstack-query/query.constants"
import { retryTransientFailures } from "~/src/integrations/tanstack-query/query.retry"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"
import "~/src/integrations/zod/zod.config"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"
import { markSessionOnDocument } from "~/src/modules/session/session.document"

import { preloadHeaderPages } from "~/src/lib/navigation/header-preload"
import { moveFocusAfterNavigation } from "~/src/lib/navigation/navigation-focus"
import { preloadWorkspacePages } from "~/src/lib/navigation/workspace-preload"

import { DefaultError } from "~/src/presentation/components/custom/page/default-error"
import { DefaultNotFound } from "~/src/presentation/components/custom/page/default-not-found"

import { routeTree } from "~/src/routeTree.gen"

interface ListenerContext {
  readonly queryClient: QueryClient
  readonly router: RegisteredRouter
}

const QUERY_ERROR_HANDLERS: readonly ((context: ListenerContext & { readonly error: Error }) => Promise<void>)[] = [recheckRefusedSession]

const QUERY_CACHE_LISTENERS: readonly ((context: ListenerContext) => void)[] = [
  recordUserDataOwner,
  rerouteRevalidatedSession,
  markSessionOnDocument,
]

const PAGE_PRELOADS: readonly ((context: ListenerContext) => void)[] = [preloadHeaderPages, preloadWorkspacePages]

export const getRouter = () => {
  const startContext = getGlobalStartContext()

  const onError = (error: Error): void => {
    for (const handle of QUERY_ERROR_HANDLERS) {
      void handle({ error, queryClient, router })
    }
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: QUERY.GC_TIME_MS,
        retry: import.meta.env.SSR ? false : retryTransientFailures,
        staleTime: QUERY.STALE_TIME_MS,
      },
    },
    mutationCache: new MutationCache({ onError }),
    queryCache: new QueryCache({ onError }),
  })

  queryClient.setQueryDefaults(I18N.MESSAGES.QUERY_KEY, I18N.MESSAGES.CACHING)

  const router = createRouter({
    context: { queryClient },
    defaultErrorComponent: DefaultError,
    defaultNotFoundComponent: DefaultNotFound,
    defaultPendingMinMs: PAGE_TRANSITIONS.PENDING_MIN_MS,
    defaultPendingMs: PAGE_TRANSITIONS.PENDING_MS,
    defaultPreload: "intent",
    defaultPreloadDelay: PAGE_TRANSITIONS.PRELOAD_DELAY_MS,
    defaultPreloadStaleTime: QUERY.ROUTER_PRELOAD_STALE_TIME_MS,
    defaultStructuralSharing: true,
    rewrite: localeRewrite,
    routeTree,
    scrollRestoration: true,
    scrollRestorationBehavior: "instant",
    scrollToTopSelectors: [`[data-scroll-restoration-id="${ELEMENT_IDS.WORKSPACE_SCROLL_RESTORATION}"]`],
    ssr: startContext ? { nonce: startContext.nonce } : {},
  })

  queryClient.getQueryCache().subscribe(() => {
    for (const listen of QUERY_CACHE_LISTENERS) {
      listen({ queryClient, router })
    }
  })

  setupRouterSsrQueryIntegration({ queryClient, router })
  moveFocusAfterNavigation(router)

  for (const preloadPages of PAGE_PRELOADS) {
    preloadPages({ queryClient, router })
  }

  return router
}
