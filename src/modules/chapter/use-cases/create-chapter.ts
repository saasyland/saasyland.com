import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { CHAPTER } from "~/src/modules/chapter/chapter.constants"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { course } from "~/src/modules/course/course.schema"

export const createChapter = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Chapter["createChapter"]) => chapterZodSchemas.createChapter.parse(input))
  .handler(async ({ data }) => {
    const [courses, siblings] = await db.batch([
      db.select({ id: course.id }).from(course).where(eq(course.id, data.courseId)),
      db.select({ position: chapter.position }).from(chapter).where(eq(chapter.courseId, data.courseId)),
    ])

    foundRow(courses)

    return db
      .insert(chapter)
      .values({ courseId: data.courseId, id: v7(), position: nextPosition(siblings), summary: data.summary, title: data.title })
      .returning({ id: chapter.id })
      .get()
  })

export const createChapterMutation = mutationOptions({
  mutationFn: (data: Chapter["createChapter"]) => createChapter({ data }),
  mutationKey: CHAPTER.MUTATION_KEYS.CREATE,
})
