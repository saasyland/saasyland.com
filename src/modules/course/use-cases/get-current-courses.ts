import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { viewerOf } from "~/src/modules/lesson/lesson.server"
import { isBeingRecorded } from "~/src/modules/lesson/lesson.utils"
import type { User } from "~/src/modules/user/user.types"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

const readCourses = () =>
  db
    .select({
      cover: course.cover,
      createdAt: course.createdAt,
      icon: course.icon,
      id: course.id,
      kind: course.kind,
      level: course.level,
      slug: course.slug,
      summary: course.summary,
      title: course.title,
    })
    .from(course)
    .where(eq(course.status, COURSE.STATUS.PUBLISHED))
    .orderBy(asc(course.position), asc(course.id))

const readLessons = () =>
  db
    .select({
      access: lesson.access,
      courseId: lesson.courseId,
      durationMs: video.durationMs,
      format: lesson.format,
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
    })
    .from(lesson)
    .innerJoin(chapter, eq(chapter.id, lesson.chapterId))
    .leftJoin(video, playableVideo)
    .where(eq(lesson.status, LESSON.STATUS.PUBLISHED))
    .orderBy(asc(chapter.position), asc(chapter.id), asc(lesson.position), asc(lesson.id))

const readProgress = (userId: User["select"]["id"]) =>
  db
    .select({ completedAt: lessonProgress.completedAt, lessonId: lessonProgress.lessonId, updatedAt: lessonProgress.updatedAt })
    .from(lessonProgress)
    .innerJoin(lesson, and(eq(lesson.id, lessonProgress.lessonId), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .where(eq(lessonProgress.userId, userId))

const latest = (dates: readonly Date[]): Date | undefined => {
  const [newest] = dates.toSorted((first, second) => second.getTime() - first.getTime())

  return newest
}

export const getCurrentCourses = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .validator((input: Course["localeInput"]) => courseZodSchemas.localeInput.parse(input))
  .handler(async ({ context, data: { locale } }) => {
    const [viewer, courses, lessons, progress] = await Promise.all([
      viewerOf(context.auth.user),
      readCourses(),
      readLessons(),
      readProgress(context.auth.user.id),
    ])

    const progressByLesson = new Map(progress.map((entry) => [entry.lessonId, entry]))

    const lessonsByCourse = Map.groupBy(
      lessons.map((entry) => {
        const lessonProgressEntry = progressByLesson.get(entry.id)

        return {
          access: entry.access,
          available: hasLessonAccess({ access: entry.access, viewer }) && !isBeingRecorded(entry),
          completed: lessonProgressEntry?.completedAt instanceof Date,
          courseId: entry.courseId,
          openedAt: lessonProgressEntry?.updatedAt,
          slug: entry.slug,
          title: entry.title,
        }
      }),
      (entry) => entry.courseId,
    )

    return {
      courses: courses.flatMap((row) => {
        const outline = lessonsByCourse.get(row.id) ?? []

        const available = outline.filter((entry) => entry.available)
        if (available.length === 0) {
          return []
        }

        const next = available.find((entry) => !entry.completed)

        return [
          {
            completed: outline.filter((entry) => entry.completed).length,
            cover: row.cover,
            createdAt: row.createdAt,
            icon: row.icon,
            id: row.id,
            kind: row.kind,
            lastOpenedAt: latest(outline.flatMap(({ openedAt }) => (openedAt ? [openedAt] : []))),
            lessons: outline.length,
            level: row.level,
            locked: outline.filter((entry) => !hasLessonAccess({ access: entry.access, viewer })).length,
            next: next && { slug: next.slug, title: localize({ locale, text: next.title }) },
            slug: row.slug,
            summary: localize({ locale, text: row.summary }),
            title: localize({ locale, text: row.title }),
          },
        ]
      }),
      readAt: new Date(),
    }
  })

export const currentCoursesQuery = ({ locale }: Course["localeInput"]) =>
  queryOptions({
    queryFn: () => getCurrentCourses({ data: { locale } }),
    queryKey: [...COURSE.QUERY_KEYS.CURRENT, locale],
  })
