import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { asc, eq, or } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyTranslationContains, containsText } from "~/src/integrations/drizzle-orm/drizzle.search"

import { SEARCH_HITS_LIMIT, SEARCH_STALE_MS } from "~/src/modules/_core/constants/search"
import { localize } from "~/src/modules/_core/utils/localized-text"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { course } from "~/src/modules/course/course.schema"
import { LESSON_QUERY_KEYS } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

import { ROUTES } from "~/src/routes"

export const searchLessons = createServerFn({ method: "GET" })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Lesson["searchLessons"]) => lessonZodSchemas.searchLessons.parse(input))
  .handler(async ({ data }): Promise<readonly SearchHit[]> => {
    const rows = await db
      .select({ course: course.title, courseId: lesson.courseId, id: lesson.id, title: lesson.title })
      .from(lesson)
      .innerJoin(course, eq(lesson.courseId, course.id))
      .where(or(anyTranslationContains({ column: lesson.title, text: data.text }), containsText({ column: lesson.slug, text: data.text })))
      .orderBy(asc(course.position), asc(lesson.position), asc(lesson.id))
      .limit(SEARCH_HITS_LIMIT)

    return rows.map((row) => ({
      detail: localize({ locale: data.locale, text: row.course }),
      id: row.id,
      title: localize({ locale: data.locale, text: row.title }),
      to: `${ROUTES.ADMIN.COURSES.INDEX}/${row.courseId}/lessons/${row.id}`,
    }))
  })

export const searchLessonsQuery = ({ locale, text }: Lesson["searchLessons"]) =>
  queryOptions({
    enabled: lessonZodSchemas.searchLessons.safeParse({ locale, text }).success,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchLessons({ data: { locale, text }, signal }),
    queryKey: [...LESSON_QUERY_KEYS.SEARCH, locale, text],
    staleTime: SEARCH_STALE_MS,
  })
