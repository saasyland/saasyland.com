import { queryOptions } from "@tanstack/react-query"
import { notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { readCourseOutline } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { resolveViewer } from "~/src/modules/lesson/lesson.server"

import { withRequest } from "~/src/lib/http/with-request"

export const getCourse = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([withRequest])
  .validator((input: Course["getCourse"]) => courseZodSchemas.getCourse.parse(input))
  .handler(async ({ context, data: { locale, slug } }) => {
    const [row] = await db
      .select()
      .from(course)
      .where(and(eq(course.slug, slug), eq(course.status, COURSE.STATUS.PUBLISHED)))
      .limit(1)

    if (row) {
      return readCourseOutline({ locale, row, viewer: await resolveViewer({ headers: context.requestHeaders }) })
    }

    throw notFound()
  })

export const courseQuery = ({ locale, slug }: Course["getCourse"]) =>
  queryOptions({
    queryFn: () => getCourse({ data: { locale, slug } }),
    queryKey: [...COURSE.QUERY_KEYS.DETAIL, locale, slug],
    staleTime: COURSE.STALE_MS,
  })
