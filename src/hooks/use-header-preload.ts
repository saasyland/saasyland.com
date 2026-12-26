import { useEffect } from "react"

import { useRouter, useRouterState } from "@tanstack/react-router"

import { HEADER_NAVIGATION } from "~/src/data/navigation"
import type { SiteEntry } from "~/src/data/navigation.constants"

import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"
import { attemptAsync } from "~/src/lib/errors/result"

interface EntryPreload {
  readonly entry: SiteEntry
  readonly router: ReturnType<typeof useRouter>
}

const preloadEntry = ({ entry: { to }, router }: EntryPreload): Promise<unknown> => {
  if (HEADER_NAVIGATION.some((listed) => listed.to === to)) {
    return router.preloadRoute({ to })
  }

  const [routes] = router.getMatchedRoutes(to)

  return Promise.all(
    routes.map(async (route) => {
      await router.loadRouteChunk(route)
    }),
  )
}

export const useHeaderPreload = (header: readonly SiteEntry[]): void => {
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
