import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"

import { omit } from "~/src/lib/collections/omit"
import { withRequest } from "~/src/lib/http/with-request"

const toClientSession = ({ session, user }: NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>) => ({
  session: omit({ keys: ["token"], object: session }),
  user,
})

export const getCurrentSession = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([withRequest])
  .handler(async ({ context }) => {
    const headers = context.requestHeaders
    const session = await auth.api.getSession({ headers })
    const isUnconfirmed = session?.user.emailVerified === false
    const current = isUnconfirmed ? await auth.api.getSession({ headers, query: { disableCookieCache: true } }) : session

    return current && toClientSession(current)
  })

export const currentSessionQuery = queryOptions({
  queryFn: () => getCurrentSession(),
  queryKey: SESSION.QUERY_KEYS.CURRENT,
  retry: false,
  staleTime: SESSION.STALE_TIME_MS,
})
