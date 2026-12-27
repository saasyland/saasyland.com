import { env } from "cloudflare:workers"

import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON_PLAYBACK_STALE_MS, LESSON_QUERY_KEYS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { playableVideo } from "~/src/modules/lesson/lesson.playable"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { resolveStoredViewer } from "~/src/modules/lesson/lesson.viewer"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { recordLessonOpened } from "~/src/modules/license/use-cases/record-lesson-opened"
import { createPlayback } from "~/src/modules/video/video.playback"
import { video } from "~/src/modules/video/video.schema"

import { withRequest } from "~/src/lib/http/with-request"

export const getLessonPlayback = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .validator((input: Lesson["getLessonPlayback"]) => lessonZodSchemas.getLessonPlayback.parse(input))
  .handler(async ({ data: { courseSlug, lessonSlug } }) => {
    const rows = await db
      .select({ captionLocales: video.captionLocales, id: video.id, lesson: { access: lesson.access, id: lesson.id } })
      .from(lesson)
      .innerJoin(course, eq(course.id, lesson.courseId))
      .innerJoin(video, playableVideo)
      .where(
        and(
          eq(course.slug, courseSlug),
          eq(course.status, COURSE_STATUS.PUBLISHED),
          eq(lesson.slug, lessonSlug),
          eq(lesson.status, LESSON_STATUS.PUBLISHED),
        ),
      )
      .limit(1)

    const row = foundRow(rows)

    const viewer = await resolveStoredViewer()
    if (hasLessonAccess({ access: row.lesson.access, viewer })) {
      const [playback] = await Promise.all([
        createPlayback({ now: Date.now(), secret: env.AUTH_SECRET, video: row }),
        recordLessonOpened({ lesson: row.lesson, viewer }),
      ])

      return playback
    }

    throw new AppError(viewer ? ERROR_CODES.FORBIDDEN : ERROR_CODES.UNAUTHORIZED)
  })

export const lessonPlaybackQuery = ({ courseSlug, lessonSlug }: Lesson["getLessonPlayback"]) =>
  queryOptions({
    queryFn: () => getLessonPlayback({ data: { courseSlug, lessonSlug } }),
    queryKey: [...LESSON_QUERY_KEYS.PLAYBACK, courseSlug, lessonSlug],
    staleTime: LESSON_PLAYBACK_STALE_MS,
  })
