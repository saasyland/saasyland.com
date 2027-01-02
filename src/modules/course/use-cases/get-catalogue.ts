import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, count, eq, isNotNull, sql } from "drizzle-orm"

import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { hasLessonAccess, mustConfirmEmail } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { viewerOf } from "~/src/modules/lesson/lesson.server"
import type { User } from "~/src/modules/user/user.types"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

import { withRequest } from "~/src/lib/http/with-request"

const readCompleted = (userId: User["select"]["id"]) =>
  db
    .select({ completed: count(lessonProgress.lessonId), courseId: lesson.courseId })
    .from(lessonProgress)
    .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
    .where(and(eq(lessonProgress.userId, userId), isNotNull(lessonProgress.completedAt), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .groupBy(lesson.courseId)

const isReady = sql`(${video.id} is not null or ${lesson.format} = ${LESSON.FORMAT.TEXT})`

const readCourses = () =>
  db
    .select({
      cover: course.cover,
      durationMs: sql<number>`coalesce(sum(${video.durationMs}), 0)`,
      icon: course.icon,
      id: course.id,
      kind: course.kind,
      lessons: count(lesson.id),
      level: course.level,
      paid: sql<number>`coalesce(sum(${lesson.access} = ${LESSON.ACCESS.PAID} and ${isReady}), 0)`,
      previews: sql<number>`coalesce(sum(${lesson.access} = ${LESSON.ACCESS.PREVIEW} and ${isReady}), 0)`,
      recorded: sql<number>`coalesce(sum(${isReady}), 0)`,
      slug: course.slug,
      summary: course.summary,
      title: course.title,
    })
    .from(course)
    .leftJoin(lesson, and(eq(lesson.courseId, course.id), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .leftJoin(video, playableVideo)
    .where(eq(course.status, COURSE.STATUS.PUBLISHED))
    .groupBy(course.id)
    .orderBy(asc(course.position), asc(course.id))

export const getCatalogue = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([withRequest])
  .validator((input: Course["localeInput"]) => courseZodSchemas.localeInput.parse(input))
  .handler(async ({ context, data: { locale } }) => {
    const published = readCourses()
    const session = await auth.api.getSession({ headers: context.requestHeaders })
    const [viewer, rows, completed] = await Promise.all([
      session?.user && viewerOf(session.user),
      published,
      session ? readCompleted(session.user.id) : [],
    ])
    const completedByCourse = new Map(completed.map((entry) => [entry.courseId, entry.completed]))

    const courses = rows.map((row) => ({
      completed: completedByCourse.get(row.id) ?? 0,
      cover: row.cover,
      durationMs: row.durationMs,
      icon: row.icon,
      id: row.id,
      kind: row.kind,
      lessons: row.lessons,
      level: row.level,
      paid: row.paid,
      previews: row.previews,
      recorded: row.recorded,
      slug: row.slug,
      summary: localize({ locale, text: row.summary }),
      title: localize({ locale, text: row.title }),
    }))

    return {
      courses,
      viewer: {
        mustConfirmEmail: mustConfirmEmail(viewer),
        signedIn: Boolean(viewer),
        unlocked: hasLessonAccess({ access: LESSON.ACCESS.PAID, viewer }),
      },
    }
  })

export const catalogueQuery = ({ locale }: Course["localeInput"]) =>
  queryOptions({
    queryFn: () => getCatalogue({ data: { locale } }),
    queryKey: [...COURSE.QUERY_KEYS.CATALOGUE, locale],
    staleTime: COURSE.STALE_MS,
  })
