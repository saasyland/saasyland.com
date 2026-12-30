import type { QueryClient } from "@tanstack/react-query"
import type { RegisteredRouter } from "@tanstack/react-router"

import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const isMarkedSignedIn = (): boolean => document.documentElement.hasAttribute(SESSION.ATTRIBUTE)

export const subscribeToSessionMark = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: [SESSION.ATTRIBUTE] })

  return () => {
    observer.disconnect()
  }
}

export const markSessionOnDocument = ({
  queryClient,
  router,
}: {
  readonly queryClient: QueryClient
  readonly router: Pick<RegisteredRouter, "isServer">
}): void => {
  const session = queryClient.getQueryState(getCurrentSessionQuery.queryKey)

  if (!router.isServer && session?.status === "success") {
    document.documentElement.toggleAttribute(SESSION.ATTRIBUTE, Boolean(session.data))
  }
}
