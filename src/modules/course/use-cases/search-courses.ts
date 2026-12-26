import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { SEARCH_HITS_LIMIT, SEARCH_STALE_MS } from "~/src/modules/_core/constants/search"
import { localize } from "~/src/modules/_core/utils/localized-text"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { titleOrSlugContains } from "~/src/modules/course/course.search"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { ROUTES } from "~/src/routes"

export const searchCourses = createServerFn({ method: "GET" })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Course["searchCourses"]) => courseZodSchemas.searchCourses.parse(input))
  .handler(async ({ data }): Promise<readonly SearchHit[]> => {
    const rows = await db
      .select({ id: course.id, slug: course.slug, title: course.title })
      .from(course)
      .where(and(...titleOrSlugContains(data.text)))
      .orderBy(asc(course.position), asc(course.id))
      .limit(SEARCH_HITS_LIMIT)

    return rows.map(({ id, slug, title }) => ({
      detail: slug,
      id,
      title: localize({ locale: data.locale, text: title }),
      to: `${ROUTES.ADMIN.COURSES.INDEX}/${id}`,
    }))
  })

export const searchCoursesQuery = ({ locale, text }: Course["searchCourses"]) =>
  queryOptions({
    enabled: courseZodSchemas.searchCourses.safeParse({ locale, text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchCourses({ data: { locale, text }, signal }),
    queryKey: [...COURSE_QUERY_KEYS.SEARCH, locale, text],
    staleTime: SEARCH_STALE_MS,
  })
