import { queryOptions } from "@tanstack/react-query"
import { notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

export const getUser = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["get"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ data: { userId } }) => {
    const [row] = await db.select().from(user).where(eq(user.id, userId)).limit(1)

    if (row) {
      return row
    }

    throw notFound()
  })

export const userQuery = (input: User["userIdInput"]) =>
  queryOptions({
    queryFn: () => getUser({ data: input }),
    queryKey: [...USER.QUERY_KEYS.DETAIL, input],
  })
