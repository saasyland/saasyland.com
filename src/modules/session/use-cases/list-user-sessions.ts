import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq, gt } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { sessionZodSchemas } from "~/src/modules/session/session.zod"

export const listUserSessions = createServerFn({ method: "GET" })
  .middleware([authorized({ session: ["list"] })])
  .validator((input: Session["listUserSessions"]) => sessionZodSchemas.listUserSessions.parse(input))
  .handler(({ data: { userId } }) => {
    const now = new Date()
    return db
      .select({
        country: session.country,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        id: session.id,
        impersonatedBy: session.impersonatedBy,
        ipAddress: session.ipAddress,
        updatedAt: session.updatedAt,
        userAgent: session.userAgent,
        userId: session.userId,
      })
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, now)))
      .orderBy(desc(session.createdAt))
  })

export const listUserSessionsQuery = (data: Session["listUserSessions"]) =>
  queryOptions({
    queryFn: ({ signal }) => listUserSessions({ data, signal }),
    queryKey: [...SESSION_QUERY_KEYS.USER, data],
  })
