import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { asc, eq, or } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyTranslationContains, containsText } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEARCH } from "~/src/modules/_core/constants/search"
import type { Search } from "~/src/modules/_core/types/search"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { searchZodSchemas } from "~/src/modules/_core/zod/search"
import { course } from "~/src/modules/course/course.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { ROUTES } from "~/src/routes"

export const searchLessons = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Lesson["searchLessons"]) => searchZodSchemas.localizedSearch.parse(input))
  .handler(async ({ data }): Promise<readonly Search["hit"][]> => {
    const rows = await db
      .select({ course: course.title, courseId: lesson.courseId, id: lesson.id, title: lesson.title })
      .from(lesson)
      .innerJoin(course, eq(lesson.courseId, course.id))
      .where(or(anyTranslationContains({ column: lesson.title, text: data.text }), containsText({ column: lesson.slug, text: data.text })))
      .orderBy(asc(course.position), asc(lesson.position), asc(lesson.id))
      .limit(SEARCH.HITS_LIMIT)

    return rows.map((row) => ({
      detail: localize({ locale: data.locale, text: row.course }),
      id: row.id,
      title: localize({ locale: data.locale, text: row.title }),
      to: `${ROUTES.ADMIN.COURSES.INDEX}/${row.courseId}/lessons/${row.id}`,
    }))
  })

export const lessonsSearchQuery = ({ locale, text }: Lesson["searchLessons"]) =>
  queryOptions({
    enabled: searchZodSchemas.localizedSearch.safeParse({ locale, text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchLessons({ data: { locale, text }, signal }),
    queryKey: [...LESSON.QUERY_KEYS.SEARCH, locale, text],
    staleTime: SEARCH.STALE_MS,
  })
