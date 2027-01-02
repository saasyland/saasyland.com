import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEARCH } from "~/src/modules/_core/constants/search"
import type { Search } from "~/src/modules/_core/types/search"
import { searchZodSchemas } from "~/src/modules/_core/zod/search"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { ROUTES } from "~/src/routes"

export const searchUsers = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["list"] })])
  .validator((input: User["searchUsers"]) => searchZodSchemas.search.parse(input))
  .handler(async ({ data }): Promise<readonly Search["hit"][]> => {
    const rows = await db
      .select({ email: user.email, id: user.id, name: user.name })
      .from(user)
      .where(and(...anyContains({ columns: [user.name, user.email], text: data.text })))
      .orderBy(desc(user.createdAt), desc(user.id))
      .limit(SEARCH.HITS_LIMIT)

    return rows.map(({ email, id, name }) => ({ detail: email, id, title: name, to: `${ROUTES.ADMIN.USERS.INDEX}/${id}` }))
  })

export const usersSearchQuery = ({ text }: User["searchUsers"]) =>
  queryOptions({
    enabled: searchZodSchemas.search.safeParse({ text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchUsers({ data: { text }, signal }),
    queryKey: [...USER.QUERY_KEYS.SEARCH, text],
    staleTime: SEARCH.STALE_MS,
  })
