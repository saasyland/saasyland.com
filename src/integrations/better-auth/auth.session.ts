import { type QueryClient, QueryObserver, hashKey, notifyManager } from "@tanstack/react-query"
import type { RegisteredRouter } from "@tanstack/react-router"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SESSION } from "~/src/modules/session/session.constants"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

const SESSION_HASH = hashKey(SESSION.QUERY_KEYS.CURRENT)

const REFUSALS = new Set<string>([ERROR_CODES.FORBIDDEN.code, ERROR_CODES.UNAUTHORIZED.code])

const removeAccountData = (queryClient: QueryClient): void => {
  queryClient.getMutationCache().clear()
  queryClient.removeQueries({ predicate: ({ meta, queryHash }) => !meta?.public && queryHash !== SESSION_HASH })
}

const reloadRoutes = async (router: Pick<RegisteredRouter, "clearCache" | "invalidate">): Promise<void> => {
  await router.invalidate()
  router.clearCache()
}

export const followSession = ({
  queryClient,
  router,
}: {
  readonly queryClient: QueryClient
  readonly router: Pick<RegisteredRouter, "clearCache" | "invalidate">
}): void => {
  const account = new QueryObserver(queryClient, {
    ...currentSessionQuery,
    enabled: false,
    notifyOnChangeProps: ["data"],
    select: (session) => session && { id: session.user.id, role: session.user.role },
  })

  account.subscribe(({ data }) => {
    const isAnotherAccount = account.getCurrentQuery().state.dataUpdateCount > 1

    document.documentElement.toggleAttribute(SESSION.ATTRIBUTE, Boolean(data))

    if (isAnotherAccount) {
      removeAccountData(queryClient)
      notifyManager.schedule(() => {
        void reloadRoutes(router)
      })
    }
  })
}

export const expireSession = async (queryClient: QueryClient): Promise<void> => {
  await queryClient.cancelQueries({ queryKey: SESSION.QUERY_KEYS.CURRENT })
  await queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.CURRENT, refetchType: "none" })
}

export const recheckRefusedSession = async ({
  error,
  queryClient,
  router,
}: {
  readonly error: Error
  readonly queryClient: QueryClient
  readonly router: Pick<RegisteredRouter, "isServer">
}): Promise<void> => {
  if (REFUSALS.has(error.message) && !router.isServer) {
    await new QueryObserver(queryClient, { ...currentSessionQuery, enabled: false }).refetch()
  }
}
