import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, count, desc, or, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, flagIs, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { holdsLicenseKey } from "~/src/modules/license/license.search"
import { USER_QUERY_KEYS, USER_STATUS } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

const statusOf = sql<string>`case when ${user.banned} then ${USER_STATUS.BANNED} when ${user.emailVerified} then ${USER_STATUS.ACTIVE} else ${USER_STATUS.PENDING} end`

const PERSON = [user.name, user.email]

const personOrLicenseContains = (text: string) => {
  if (text === "") {
    return []
  }

  const matches = [...anyContains({ columns: PERSON, text }), holdsLicenseKey(text)]

  return [or(...matches)]
}

const matching = ({ filters, search }: { readonly filters: User["userFilters"]; readonly search: string }): SQL | undefined =>
  and(
    ...personOrLicenseContains(search),
    ...anyContains({ columns: PERSON, text: filters.user }),
    ...oneOf({ column: user.role, values: filters.role }),
    ...oneOf({ column: statusOf, values: filters.status }),
    ...flagIs({ column: user.emailVerified, flag: filters.emailVerified }),
    ...flagIs({ column: user.twoFactorEnabled, flag: filters.twoFactorEnabled }),
    ...oneOf({ column: user.timezone, values: filters.timezone }),
    ...withinDates({ expression: user.createdAt, range: filters.createdAt }),
    ...withinDates({ expression: user.updatedAt, range: filters.updatedAt }),
  )

const sortColumns = {
  createdAt: user.createdAt,
  emailVerified: user.emailVerified,
  role: user.role,
  status: statusOf,
  timezone: user.timezone,
  twoFactorEnabled: user.twoFactorEnabled,
  updatedAt: user.updatedAt,
  user: user.name,
}

export const getUsers = createServerFn({ method: "GET" })
  .middleware([authorized({ user: ["list"] })])
  .validator((input: User["getUsers"]) => userZodSchemas.getUsers.parse(input))
  .handler(async ({ data }) => {
    const where = matching({ filters: data.filters, search: data.search })
    const [rows, totals] = await db.batch([
      db
        .select()
        .from(user)
        .where(where)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), desc(user.createdAt), desc(user.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db
        .select({
          pendingVerification: sql<number>`coalesce(sum(case when ${user.emailVerified} = 0 and ${user.banned} = 0 then 1 else 0 end), 0)`,
          total: count(),
        })
        .from(user)
        .where(where),
    ])

    return {
      pendingVerification: totals.reduce((sum, row) => sum + row.pendingVerification, 0),
      rows,
      total: totals.reduce((sum, row) => sum + row.total, 0),
    }
  })

export const getUsersPageQuery = (input: User["getUsers"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getUsers>>>({
    queryFn: ({ signal }) => getUsers({ data: input, signal }),
    queryKey: [...USER_QUERY_KEYS.LIST, userZodSchemas.getUsers.parse(input)],
  })
