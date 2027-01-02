import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEARCH } from "~/src/modules/_core/constants/search"
import type { Search } from "~/src/modules/_core/types/search"
import { searchZodSchemas } from "~/src/modules/_core/zod/search"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

export const searchOrders = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["searchOrders"]) => searchZodSchemas.search.parse(input))
  .handler(async ({ data }): Promise<readonly Search["hit"][]> => {
    const rows = await db
      .select({ customerId: order.customerId, description: order.description, email: user.email, id: order.id, name: user.name })
      .from(order)
      .leftJoin(user, eq(order.userId, user.id))
      .where(and(...anyContains({ columns: [order.id, order.customerId, user.name, user.email], text: data.text })))
      .orderBy(desc(order.placedAt), desc(order.id))
      .limit(SEARCH.HITS_LIMIT)

    return rows.map(({ customerId, description, email, id, name }) => ({
      detail: [id, description].join(ORDER.DETAIL_SEPARATOR),
      id,
      title: name ?? email ?? customerId,
      to: `${ROUTES.ADMIN.ORDERS.INDEX}/${id}`,
    }))
  })

export const ordersSearchQuery = ({ text }: Order["searchOrders"]) =>
  queryOptions({
    enabled: searchZodSchemas.search.safeParse({ text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchOrders({ data: { text }, signal }),
    queryKey: [...ORDER.QUERY_KEYS.SEARCH, text],
    staleTime: SEARCH.STALE_MS,
  })
