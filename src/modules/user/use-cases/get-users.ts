import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, count, desc, eq, inArray, or, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { countWhere } from "~/src/integrations/drizzle-orm/drizzle.aggregates"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, flagIs, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { license } from "~/src/modules/license/license.schema"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { totalOf } from "~/src/lib/collections/total"

const statusOf = sql<string>`case when ${user.banned} then ${USER.STATUS.BANNED} when ${user.emailVerified} then ${USER.STATUS.ACTIVE} else ${USER.STATUS.PENDING} end`

const PERSON = [user.name, user.email]

const personOrLicenseContains = (text: string | undefined) => {
  if (text) {
    const matches = [
      ...anyContains({ columns: PERSON, text }),
      inArray(user.id, db.select({ userId: license.userId }).from(license).where(eq(license.key, text))),
    ]

    return [or(...matches)]
  }

  return []
}

const matching = ({ filters, search }: { readonly filters: User["userFilters"]; readonly search: string | undefined }): SQL | undefined =>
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

export const getUsers = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["list"] })])
  .validator((input: User["getUsers"]) => userZodSchemas.getUsers.parse(input))
  .handler(async ({ data }) => {
    const where = matching({ filters: data.filters, search: data.search })
    const isPending = and(eq(user.emailVerified, false), eq(user.banned, false))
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
          pendingVerification: countWhere(isPending),
          total: count(),
        })
        .from(user)
        .where(where),
    ])

    return {
      pendingVerification: totalOf({ rows: totals, value: (row) => row.pendingVerification }),
      readAt: new Date(),
      rows,
      total: totalOf({ rows: totals, value: (row) => row.total }),
    }
  })

export const usersPageQuery = (input: User["getUsers"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getUsers>>>({
    queryFn: ({ signal }) => getUsers({ data: input, signal }),
    queryKey: [...USER.QUERY_KEYS.LIST, userZodSchemas.getUsers.parse(input)],
  })
