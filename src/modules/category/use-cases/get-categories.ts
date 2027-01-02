import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, count, desc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, equalTo, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { CATEGORY } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

import { totalOf } from "~/src/lib/collections/total"

const sortColumns = {
  createdAt: category.createdAt,
  name: category.name,
  updatedAt: category.updatedAt,
  visibility: category.visibility,
}

const NAMED = [category.name, category.description]

const matching = ({ filters, kind, search }: Category["categoryList"]): SQL | undefined =>
  and(
    ...equalTo({ column: category.kind, value: kind }),
    ...anyContains({ columns: NAMED, text: search }),
    ...anyContains({ columns: NAMED, text: filters.name }),
    ...oneOf({ column: category.visibility, values: filters.visibility }),
    ...withinDates({ expression: category.createdAt, range: filters.createdAt }),
    ...withinDates({ expression: category.updatedAt, range: filters.updatedAt }),
  )

export const getCategories = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ category: ["read"] })])
  .validator((input: Category["getCategories"]) => categoryZodSchemas.getCategories.parse(input))
  .handler(async ({ data }) => {
    const filter = matching(data)
    const [rows, totals] = await db.batch([
      db
        .select()
        .from(category)
        .where(filter)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), desc(category.createdAt), desc(category.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(category).where(filter),
    ])

    return { rows, total: totalOf({ rows: totals, value: (row) => row.total }) }
  })

export const categoriesPageQuery = (input: Category["getCategories"] = {}) =>
  queryOptions({
    queryFn: ({ signal }) => getCategories({ data: input, signal }),
    queryKey: [...CATEGORY.QUERY_KEYS.LIST, categoryZodSchemas.getCategories.parse(input)],
  })

export const categoriesQuery = categoriesPageQuery()
