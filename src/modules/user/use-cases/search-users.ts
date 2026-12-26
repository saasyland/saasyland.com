import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains } from "~/src/integrations/drizzle-orm/drizzle.search"

import { SEARCH_HITS_LIMIT, SEARCH_STALE_MS } from "~/src/modules/_core/constants/search"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { ROUTES } from "~/src/routes"

export const searchUsers = createServerFn({ method: "GET" })
  .middleware([authorized({ user: ["list"] })])
  .validator((input: User["searchUsers"]) => userZodSchemas.searchUsers.parse(input))
  .handler(async ({ data }): Promise<readonly SearchHit[]> => {
    const rows = await db
      .select({ email: user.email, id: user.id, name: user.name })
      .from(user)
      .where(and(...anyContains({ columns: [user.name, user.email], text: data.text })))
      .orderBy(desc(user.createdAt), desc(user.id))
      .limit(SEARCH_HITS_LIMIT)

    return rows.map(({ email, id, name }) => ({ detail: email, id, title: name, to: `${ROUTES.ADMIN.USERS.INDEX}/${id}` }))
  })

export const searchUsersQuery = ({ text }: User["searchUsers"]) =>
  queryOptions({
    enabled: userZodSchemas.searchUsers.safeParse({ text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchUsers({ data: { text }, signal }),
    queryKey: [...USER_QUERY_KEYS.SEARCH, text],
    staleTime: SEARCH_STALE_MS,
  })
