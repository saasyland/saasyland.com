import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEARCH } from "~/src/modules/_core/constants/search"
import type { Search } from "~/src/modules/_core/types/search"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { searchZodSchemas } from "~/src/modules/_core/zod/search"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { titleOrSlugContains } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"

import { ROUTES } from "~/src/routes"

export const searchCourses = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Course["searchCourses"]) => searchZodSchemas.localizedSearch.parse(input))
  .handler(async ({ data }): Promise<readonly Search["hit"][]> => {
    const rows = await db
      .select({ id: course.id, slug: course.slug, title: course.title })
      .from(course)
      .where(and(...titleOrSlugContains(data.text)))
      .orderBy(asc(course.position), asc(course.id))
      .limit(SEARCH.HITS_LIMIT)

    return rows.map(({ id, slug, title }) => ({
      detail: slug,
      id,
      title: localize({ locale: data.locale, text: title }),
      to: `${ROUTES.ADMIN.COURSES.INDEX}/${id}`,
    }))
  })

export const coursesSearchQuery = ({ locale, text }: Course["searchCourses"]) =>
  queryOptions({
    enabled: searchZodSchemas.localizedSearch.safeParse({ locale, text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchCourses({ data: { locale, text }, signal }),
    queryKey: [...COURSE.QUERY_KEYS.SEARCH, locale, text],
    staleTime: SEARCH.STALE_MS,
  })
