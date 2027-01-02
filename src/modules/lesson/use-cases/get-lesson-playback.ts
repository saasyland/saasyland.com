import { env } from "cloudflare:workers"

import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { resolveViewer } from "~/src/modules/lesson/lesson.server"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { recordLessonOpened } from "~/src/modules/license/use-cases/record-lesson-opened"
import { createPlayback } from "~/src/modules/video/video.playback"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

import { withRequest } from "~/src/lib/http/with-request"

export const getLessonPlayback = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRequest])
  .validator((input: Lesson["getLessonPlayback"]) => lessonZodSchemas.getLessonPlayback.parse(input))
  .handler(async ({ context, data: { courseSlug, lessonSlug } }) => {
    const rows = await db
      .select({ captionLocales: video.captionLocales, id: video.id, lesson: { access: lesson.access, id: lesson.id } })
      .from(lesson)
      .innerJoin(course, eq(course.id, lesson.courseId))
      .innerJoin(video, playableVideo)
      .where(
        and(
          eq(course.slug, courseSlug),
          eq(course.status, COURSE.STATUS.PUBLISHED),
          eq(lesson.slug, lessonSlug),
          eq(lesson.status, LESSON.STATUS.PUBLISHED),
        ),
      )
      .limit(1)

    const row = foundRow(rows)

    const viewer = await resolveViewer({ headers: context.requestHeaders, query: { disableCookieCache: true } })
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
    queryKey: [...LESSON.QUERY_KEYS.PLAYBACK, courseSlug, lessonSlug],
    staleTime: LESSON.PLAYBACK_STALE_MS,
  })
