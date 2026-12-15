import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import { getRequestSession } from "~/src/integrations/better-auth/auth.session"

import { SESSION_QUERY_KEYS, SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"

import { withRequest } from "~/src/lib/with-request"

type RequestSession = NonNullable<Awaited<ReturnType<typeof getRequestSession>>>

const toClientSession = ({ session: { token: _token, ...session }, user }: RequestSession) => ({ session, user })

export const getCurrentSession = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .handler(async () => {
    const session = await getRequestSession(getRequest())
    return session && toClientSession(session)
  })

export const getCurrentSessionQuery = queryOptions({
  queryFn: ({ signal }) => getCurrentSession({ signal }),
  queryKey: SESSION_QUERY_KEYS.CURRENT,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
  retry: false,
  staleTime: SESSION_STALE_TIME_MS,
})

export const recheckSessionQuery = queryOptions({
  gcTime: 0,
  queryFn: ({ signal }) => getCurrentSession({ signal }),
  queryKey: SESSION_QUERY_KEYS.RECHECK,
  retry: false,
  staleTime: 0,
})
