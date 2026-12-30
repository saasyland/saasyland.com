import type { RegisteredRouter } from "@tanstack/react-router"

import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"

export const preloadAfterNavigation = ({
  preload,
  router,
}: {
  readonly preload: (shownPath: string) => void
  readonly router: Pick<RegisteredRouter, "subscribe">
}): void => {
  let shownPath = ""
  let waiting = new AbortController()

  router.subscribe("onRendered", ({ toLocation: { pathname } }) => {
    if (pathname === shownPath) {
      return
    }

    waiting.abort()
    waiting = new AbortController()
    shownPath = pathname

    preloadAfterInteraction({
      preload: () => {
        preload(pathname)
      },

      signal: waiting.signal,
    })
  })
}
