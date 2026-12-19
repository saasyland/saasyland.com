import { type QueryCacheNotifyEvent, matchQuery } from "@tanstack/react-query"
import type { AnyRouter } from "@tanstack/react-router"

import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const isMarkedSignedIn = (): boolean => document.documentElement.hasAttribute(SESSION_ATTRIBUTE)

export const markSessionOnDocument = ({
  event,
  router,
}: {
  readonly event: QueryCacheNotifyEvent
  readonly router: Pick<AnyRouter, "isServer">
}): void => {
  if (
    router.isServer ||
    event.type !== "updated" ||
    event.action.type !== "success" ||
    !matchQuery({ exact: true, queryKey: getCurrentSessionQuery.queryKey }, event.query)
  ) {
    return
  }

  document.documentElement.toggleAttribute(SESSION_ATTRIBUTE, event.action.data !== null)
}
