import type { QueryClient } from "@tanstack/react-query"
import type { RegisteredRouter } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { pageNamespaces, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { isWorkspacePage, workspaceOfPath } from "~/src/lib/account/workspace-routes"
import { attemptAsync } from "~/src/lib/errors/result"
import { preloadAfterNavigation } from "~/src/lib/navigation/page-preload"

export const preloadWorkspacePages = ({
  queryClient,
  router,
}: {
  readonly queryClient: QueryClient
  readonly router: RegisteredRouter
}): void => {
  preloadAfterNavigation({
    preload: (shownPath) => {
      const workspace = workspaceOfPath(shownPath)

      if (workspace) {
        const routes = Object.values({ ...router.routesById }).filter((route) => route.isRoot || isWorkspacePage({ route, workspace }))
        const namespaces = pageNamespaces(routes.map(({ options }) => options))

        for (const route of routes) {
          void attemptAsync(async () => {
            await router.loadRouteChunk(route)
          })
        }

        void attemptAsync(() => preloadNamespaces({ locale: getCurrentLocale(), namespaces, queryClient }))
      }
    },

    router,
  })
}
