import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"

import { SESSION_QUERY_KEYS, SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"

import { omit } from "~/src/lib/collections/omit"
import { withRequest } from "~/src/lib/http/with-request"

const toClientSession = ({ session, user }: NonNullable<Awaited<ReturnType<typeof getRequestSession>>>) => ({
  session: omit({ keys: ["token"], object: session }),
  user,
})

export const getCurrentSession = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(async () => {
    const request = getRequest()
    const session = await getRequestSession(request)
    const current = session?.user.emailVerified === false ? await getStoredRequestSession(request) : session

    return current && toClientSession(current)
  })

export const getCurrentSessionQuery = queryOptions({
  queryFn: () => getCurrentSession(),
  queryKey: SESSION_QUERY_KEYS.CURRENT,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
  retry: false,
  staleTime: SESSION_STALE_TIME_MS,
})

export const recheckSessionQuery = queryOptions({
  gcTime: 0,
  queryFn: () => getCurrentSession(),
  queryKey: SESSION_QUERY_KEYS.RECHECK,
  retry: false,
  staleTime: 0,
})
