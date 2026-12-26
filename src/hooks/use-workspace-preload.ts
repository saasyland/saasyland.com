import { useEffect } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { type AnyRoute, type AnyRouter, useRouter } from "@tanstack/react-router"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { type Workspace, isWorkspacePage } from "~/src/lib/account/workspace-routes"
import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"
import { attemptAsync } from "~/src/lib/errors/result"

export const useWorkspacePreload = (workspace: Workspace): void => {
  const router: AnyRouter = useRouter()
  const queryClient = useQueryClient()

  useEffect(
    () =>
      preloadAfterInteraction(() => {
        const locale = getCurrentLocale()
        const routes = Object.values<AnyRoute>(router.routesById).filter((route) => route.isRoot || isWorkspacePage({ route, workspace }))
        for (const route of routes) {
          void attemptAsync(async () => {
            await router.loadRouteChunk(route)
          })
          void attemptAsync(() => preloadNamespaces({ locale, namespaces: route.options.staticData?.namespaces ?? [], queryClient }))
        }
      }),
    [queryClient, router, workspace],
  )
}
