import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq, inArray } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { resolveViewer } from "~/src/modules/lesson/lesson.server"
import { isBeingRecorded, lessonTotals } from "~/src/modules/lesson/lesson.utils"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

import { withRequest } from "~/src/lib/http/with-request"

const readCourses = () =>
  db
    .select({
      cover: course.cover,
      icon: course.icon,
      id: course.id,
      kind: course.kind,
      level: course.level,
      slug: course.slug,
      title: course.title,
    })
    .from(course)
    .where(eq(course.status, COURSE.STATUS.PUBLISHED))
    .orderBy(asc(course.position), asc(course.id))
    .limit(COURSE.SHOWCASE.COURSES)

const readLessons = (courseIds: readonly string[]) =>
  db
    .select({
      access: lesson.access,
      courseId: lesson.courseId,
      durationMs: video.durationMs,
      format: lesson.format,
      slug: lesson.slug,
      title: lesson.title,
    })
    .from(lesson)
    .innerJoin(chapter, eq(chapter.id, lesson.chapterId))
    .leftJoin(video, playableVideo)
    .where(and(inArray(lesson.courseId, [...courseIds]), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .orderBy(asc(chapter.position), asc(chapter.id), asc(lesson.position), asc(lesson.id))

export const getCourseShowcase = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([withRequest])
  .validator((input: Course["localeInput"]) => courseZodSchemas.localeInput.parse(input))
  .handler(async ({ context, data: { locale } }) => {
    const [courses, viewer] = await Promise.all([readCourses(), resolveViewer({ headers: context.requestHeaders })])
    const lessons = await readLessons(courses.map(({ id }) => id))
    const lessonsByCourse = Map.groupBy(lessons, (entry) => entry.courseId)

    return courses.map((entry) => {
      const courseLessons = (lessonsByCourse.get(entry.id) ?? []).map(({ access, durationMs, format, slug, title }) => ({
        access,
        durationMs,
        format,
        locked: !hasLessonAccess({ access, viewer }),
        recording: isBeingRecorded({ durationMs, format }),
        slug,
        title: localize({ locale, text: title }),
      }))

      const totals = lessonTotals(courseLessons)

      return {
        cover: entry.cover,
        durationMs: totals.durationMs,
        icon: entry.icon,
        id: entry.id,
        kind: entry.kind,
        lessonCount: totals.lessons,
        lessons: courseLessons.slice(0, COURSE.SHOWCASE.LESSONS),
        level: entry.level,
        previewCount: totals.previews,
        recordedCount: totals.recorded,
        slug: entry.slug,
        title: localize({ locale, text: entry.title }),
      }
    })
  })

export const courseShowcaseQuery = ({ locale }: Course["localeInput"]) =>
  queryOptions({
    queryFn: () => getCourseShowcase({ data: { locale } }),
    queryKey: [...COURSE.QUERY_KEYS.SHOWCASE, locale],
    staleTime: COURSE.STALE_MS,
  })
