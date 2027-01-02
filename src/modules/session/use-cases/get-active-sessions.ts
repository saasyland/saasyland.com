import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq, gt, isNull } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"

export const getActiveSessions = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(({ context }) => {
    const now = new Date()

    return db
      .select({
        country: session.country,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        id: session.id,
        ipAddress: session.ipAddress,
        updatedAt: session.updatedAt,
        userAgent: session.userAgent,
      })
      .from(session)
      .where(and(eq(session.userId, context.auth.user.id), gt(session.expiresAt, now), isNull(session.impersonatedBy)))
      .orderBy(desc(session.createdAt))
  })

export const activeSessionsQuery = queryOptions({ queryFn: () => getActiveSessions(), queryKey: SESSION.QUERY_KEYS.ACTIVE })
