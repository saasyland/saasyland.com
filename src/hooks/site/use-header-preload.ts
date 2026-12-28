import { useEffect } from "react"

import { useRouter, useRouterState } from "@tanstack/react-router"

import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"
import { attemptAsync } from "~/src/lib/errors/result"

const preloadEntry = ({
  entry: { to },
  router,
}: {
  readonly entry: SiteNavigation["link"]
  readonly router: ReturnType<typeof useRouter>
}): Promise<unknown> => {
  if (SITE_NAVIGATION.HEADER.some((listed) => listed.to === to)) {
    return router.preloadRoute({ to })
  }

  const [routes] = router.getMatchedRoutes(to)

  return Promise.all(
    routes.map(async (route) => {
      await router.loadRouteChunk(route)
    }),
  )
}

export const useHeaderPreload = (header: readonly SiteNavigation["link"][]): void => {
  const router = useRouter()
  const shownPath = useRouterState({ select: ({ resolvedLocation }) => resolvedLocation?.pathname })

  useEffect(
    () =>
      preloadAfterInteraction(() => {
        for (const entry of header.filter(({ to }) => to !== shownPath)) {
          void attemptAsync(() => preloadEntry({ entry, router }))
        }
      }),
    [header, router, shownPath],
  )
}
