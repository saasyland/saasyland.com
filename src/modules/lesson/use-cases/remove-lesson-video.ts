import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, notExists, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { video } from "~/src/modules/video/video.schema"
import { removeVideoObjects } from "~/src/modules/video/video.server"

export const removeLessonVideo = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"], video: ["delete"] })])
  .validator((input: Lesson["lessonIdInput"]) => lessonZodSchemas.lessonIdInput.parse(input))
  .handler(async ({ data: { lessonId } }) => {
    const attached = foundRow(
      await db
        .select({ videoId: video.id })
        .from(lesson)
        .innerJoin(video, eq(video.id, lesson.videoId))
        .where(eq(lesson.id, lessonId))
        .limit(1),
    )

    const users = db.select({ id: lesson.id }).from(lesson).where(eq(lesson.videoId, video.id))
    const unusedVideo = and(eq(video.id, attached.videoId), notExists(users))

    const [, [removed]] = await db.batch([
      db
        .update(lesson)
        .set({ videoId: sql`null` })
        .where(eq(lesson.id, lessonId)),
      db.delete(video).where(unusedVideo).returning({ id: video.id }),
    ])

    if (removed) {
      await removeVideoObjects(removed.id)
    }

    return { deleted: Boolean(removed), lessonId }
  })

export const removeLessonVideoMutation = mutationOptions({
  mutationFn: (data: Lesson["lessonIdInput"]) => removeLessonVideo({ data }),
  mutationKey: LESSON.MUTATION_KEYS.REMOVE_VIDEO,
})
