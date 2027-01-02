import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, asc, count, eq, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { oneOf, sortedBy, withinDates, withinNumbers } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDERING } from "~/src/modules/_core/constants/ordering"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { titleOrSlugContains } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { totalOf } from "~/src/lib/collections/total"

const OTHER = sql.identifier("other_course")

const otherColumn = (column: { readonly name: string }) => sql`${OTHER}.${sql.identifier(column.name)}`

const place =
  sql<number>`(select count(*) from ${course} as ${OTHER} where (${otherColumn(course.position)}, ${otherColumn(course.id)}) < (${course.position}, ${course.id})) + ${ORDERING.FIRST_POSITION}`.mapWith(
    Number,
  )

const matching = ({
  filters,
  search,
}: {
  readonly filters: Course["courseFilters"]
  readonly search: string | undefined
}): SQL | undefined =>
  and(
    ...titleOrSlugContains(search),
    ...titleOrSlugContains(filters.course),
    ...oneOf({ column: course.kind, values: filters.kind }),
    ...oneOf({ column: course.status, values: filters.status }),
    ...withinDates({ expression: course.updatedAt, range: filters.updatedAt }),
  )

export const getCourses = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Course["getCourses"]) => courseZodSchemas.getCourses.parse(input))
  .handler(async ({ data }) => {
    const lessons = count(lesson.id)

    const sortColumns = {
      kind: course.kind,
      lessons,
      status: course.status,
      updatedAt: course.updatedAt,
    }

    const where = matching({ filters: data.filters, search: data.search })
    const having = and(...withinNumbers({ expression: lessons, range: data.filters.lessons }))

    const listed = db
      .select({ id: course.id })
      .from(course)
      .leftJoin(lesson, eq(lesson.courseId, course.id))
      .where(where)
      .groupBy(course.id)
      .having(having)
      .as("listed")

    const [rows, totals] = await db.batch([
      db
        .select({
          id: course.id,
          kind: course.kind,
          lessons,
          position: place,
          slug: course.slug,
          status: course.status,
          title: course.title,
          updatedAt: course.updatedAt,
        })
        .from(course)
        .leftJoin(lesson, eq(lesson.courseId, course.id))
        .where(where)
        .groupBy(course.id)
        .having(having)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), asc(course.position), asc(course.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(listed),
    ])

    return { rows, total: totalOf({ rows: totals, value: (row) => row.total }) }
  })

export const coursesPageQuery = (input: Course["getCourses"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getCourses>>>({
    queryFn: ({ signal }) => getCourses({ data: input, signal }),
    queryKey: [...COURSE.QUERY_KEYS.LIST, courseZodSchemas.getCourses.parse(input)],
  })
