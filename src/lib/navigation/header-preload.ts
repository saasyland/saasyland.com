import type { QueryClient } from "@tanstack/react-query"
import type { RegisteredRouter } from "@tanstack/react-router"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"

import { visitorWorkspaces } from "~/src/lib/account/visitor-workspace"
import { attemptAsync } from "~/src/lib/errors/result"
import { preloadAfterNavigation } from "~/src/lib/navigation/page-preload"
import { siteNavigation } from "~/src/lib/navigation/site-navigation"

const WORKSPACE_READERS: readonly ((queryClient: QueryClient) => Promise<readonly string[]>)[] = [visitorWorkspaces]

const preloadEntry = async ({ router, to }: { readonly router: RegisteredRouter; readonly to: string }): Promise<void> => {
  if (SITE_NAVIGATION.HEADER.some((entry) => entry.to === to)) {
    await router.preloadRoute({ to })

    return
  }

  const [routes] = router.getMatchedRoutes(to)

  await Promise.all(
    routes.map(async (route) => {
      await router.loadRouteChunk(route)
    }),
  )
}

const preloadHeader = async ({
  queryClient,
  router,
  shownPath,
}: {
  readonly queryClient: QueryClient
  readonly router: RegisteredRouter
  readonly shownPath: string
}): Promise<void> => {
  const workspaces = await Promise.all(WORKSPACE_READERS.map((read) => read(queryClient)))
  const [workspace] = workspaces.flat()
  const { header } = siteNavigation(workspace)

  await Promise.all(header.filter(({ to }) => to !== shownPath).map(({ to }) => attemptAsync(() => preloadEntry({ router, to }))))
}

export const preloadHeaderPages = ({
  queryClient,
  router,
}: {
  readonly queryClient: QueryClient
  readonly router: RegisteredRouter
}): void => {
  preloadAfterNavigation({
    preload: (shownPath) => {
      if (document.querySelector(`#${ELEMENT_IDS.SITE_HEADER}`)) {
        void attemptAsync(() => preloadHeader({ queryClient, router, shownPath }))
      }
    },

    router,
  })
}
