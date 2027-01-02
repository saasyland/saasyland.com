import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq, gt } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const listUserSessions = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ session: ["list"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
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

export const userSessionsQuery = (data: User["userIdInput"]) =>
  queryOptions({
    queryFn: () => listUserSessions({ data }),
    queryKey: [...SESSION.QUERY_KEYS.USER, data],
  })
