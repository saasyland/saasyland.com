import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { desc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"

export const getUserWithdrawals = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["get"] })])
  .validator((input: User["userIdInput"]) => userZodSchemas.userIdInput.parse(input))
  .handler(async ({ data: { userId } }) => {
    const rows = await db
      .select({
        acknowledgedAt: withdrawal.acknowledgedAt,
        channel: withdrawal.channel,
        createdAt: withdrawal.createdAt,
        eligibility: withdrawal.eligibility,
        email: withdrawal.email,
        id: withdrawal.id,
        name: withdrawal.name,
        reference: withdrawal.reference,
      })
      .from(withdrawal)
      .where(eq(withdrawal.userId, userId))
      .orderBy(desc(withdrawal.createdAt), desc(withdrawal.id))

    return { rows }
  })

export const userWithdrawalsQuery = (input: User["userIdInput"]) =>
  queryOptions({
    queryFn: () => getUserWithdrawals({ data: input }),
    queryKey: [...WITHDRAWAL.QUERY_KEYS.USER, input],
  })
