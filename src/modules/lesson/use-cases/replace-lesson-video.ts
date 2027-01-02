import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { video } from "~/src/modules/video/video.schema"

export const replaceLessonVideo = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Lesson["replaceLessonVideo"]) => lessonZodSchemas.replaceLessonVideo.parse(input))
  .handler(async ({ data: { lessonId, videoId } }) => {
    foundRow(await db.select({ id: video.id }).from(video).where(eq(video.id, videoId)).limit(1))

    return foundRow(await db.update(lesson).set({ videoId }).where(eq(lesson.id, lessonId)).returning({ id: lesson.id }))
  })

export const replaceLessonVideoMutation = mutationOptions({
  mutationFn: (data: Lesson["replaceLessonVideo"]) => replaceLessonVideo({ data }),
  mutationKey: LESSON.MUTATION_KEYS.REPLACE_VIDEO,
})
