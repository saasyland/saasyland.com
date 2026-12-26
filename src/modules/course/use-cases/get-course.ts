import { queryOptions } from "@tanstack/react-query"
import { notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { COURSE_QUERY_KEYS, COURSE_STALE_MS, COURSE_STATUS } from "~/src/modules/course/course.constants"
import { readCourseOutline } from "~/src/modules/course/course.outline"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { resolveViewer } from "~/src/modules/lesson/lesson.viewer"

import { withRequest } from "~/src/lib/http/with-request"

export const getCourse = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .validator((input: Course["getCourse"]) => courseZodSchemas.getCourse.parse(input))
  .handler(async ({ data: { locale, slug } }) => {
    const [row] = await db
      .select()
      .from(course)
      .where(and(eq(course.slug, slug), eq(course.status, COURSE_STATUS.PUBLISHED)))
      .limit(1)

    if (row) {
      return readCourseOutline({ course: row, locale, viewer: await resolveViewer() })
    }

    throw notFound()
  })

export const courseQuery = ({ locale, slug }: Course["getCourse"]) =>
  queryOptions({
    queryFn: () => getCourse({ data: { locale, slug } }),
    queryKey: [...COURSE_QUERY_KEYS.DETAIL, locale, slug],
    staleTime: COURSE_STALE_MS,
  })
