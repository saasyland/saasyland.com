import { MutationCache, QueryCache, type QueryCacheNotifyEvent, QueryClient } from "@tanstack/react-query"
import { type AnyRouter, createRouter } from "@tanstack/react-router"
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query"
import { getGlobalStartContext } from "@tanstack/react-start"

import { recheckRefusedSession, recordUserDataOwner, rerouteRevalidatedSession } from "~/src/integrations/better-auth/auth.routes"
import { QUERY_GC_TIME_MS, QUERY_STALE_TIME_MS, ROUTER_PRELOAD_STALE_TIME_MS } from "~/src/integrations/tanstack-query/query.constants"
import { retryTransientFailures } from "~/src/integrations/tanstack-query/query.retry"
import { keepMessagesCached } from "~/src/integrations/use-intl/i18n.messages"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"
import "~/src/integrations/zod/zod.config"

import { markSessionOnDocument } from "~/src/modules/session/session.document"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/presentation/theme/layout"
import { NAVIGATION_PENDING_MIN_MS, NAVIGATION_PENDING_MS, NAVIGATION_PRELOAD_DELAY_MS } from "~/src/presentation/theme/timing"

import { restoreLostPointerDowns } from "~/src/lib/lost-pointer-down"
import { moveFocusAfterNavigation } from "~/src/lib/navigation-focus"
import { listenForStaleBuilds } from "~/src/lib/stale-build"

import { DefaultError } from "~/src/presentation/components/custom/default-error"
import { DefaultNotFound } from "~/src/presentation/components/custom/default-not-found"

import { routeTree } from "~/src/routeTree.gen"

export interface RouterContext {
  queryClient: QueryClient
}

interface QueryError {
  readonly error: Error
  readonly queryClient: QueryClient
  readonly router: AnyRouter
}

const QUERY_ERROR_HANDLERS: readonly ((queryError: QueryError) => Promise<void>)[] = [recheckRefusedSession]

interface QueryCacheEvent {
  readonly event: QueryCacheNotifyEvent
  readonly queryClient: QueryClient
  readonly router: AnyRouter
}

const QUERY_CACHE_LISTENERS: readonly ((cacheEvent: QueryCacheEvent) => void)[] = [
  recordUserDataOwner,
  rerouteRevalidatedSession,
  markSessionOnDocument,
]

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
        gcTime: QUERY_GC_TIME_MS,
        retry: import.meta.env.SSR ? false : retryTransientFailures,
        staleTime: QUERY_STALE_TIME_MS,
      },
    },
    mutationCache: new MutationCache({ onError }),
    queryCache: new QueryCache({ onError }),
  })

  keepMessagesCached(queryClient)

  const router = createRouter({
    context: { queryClient },
    defaultErrorComponent: DefaultError,
    defaultNotFoundComponent: DefaultNotFound,
    defaultPendingMinMs: NAVIGATION_PENDING_MIN_MS,
    defaultPendingMs: NAVIGATION_PENDING_MS,
    defaultPreload: "intent",
    defaultPreloadDelay: NAVIGATION_PRELOAD_DELAY_MS,
    defaultPreloadStaleTime: ROUTER_PRELOAD_STALE_TIME_MS,
    defaultStructuralSharing: true,
    rewrite: LOCALE_REWRITE,
    routeTree,
    scrollRestoration: true,
    scrollRestorationBehavior: "instant",
    scrollToTopSelectors: [`[data-scroll-restoration-id="${WORKSPACE_SCROLL_RESTORATION_ID}"]`],
    ssr: startContext ? { nonce: startContext.nonce } : {},
  })

  queryClient.getQueryCache().subscribe((event) => {
    for (const listen of QUERY_CACHE_LISTENERS) {
      listen({ event, queryClient, router })
    }
  })

  setupRouterSsrQueryIntegration({ queryClient, router })

  if (!router.isServer) {
    listenForStaleBuilds()
    restoreLostPointerDowns()
    moveFocusAfterNavigation(router)
  }

  return router
}
