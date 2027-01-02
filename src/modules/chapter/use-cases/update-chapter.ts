import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { CHAPTER } from "~/src/modules/chapter/chapter.constants"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"

export const updateChapter = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Chapter["updateChapter"]) => chapterZodSchemas.updateChapter.parse(input))
  .handler(async ({ data }) =>
    foundRow(
      await db
        .update(chapter)
        .set({ summary: data.summary, title: data.title })
        .where(eq(chapter.id, data.chapterId))
        .returning({ id: chapter.id }),
    ),
  )

export const updateChapterMutation = mutationOptions({
  mutationFn: (data: Chapter["updateChapter"]) => updateChapter({ data }),
  mutationKey: CHAPTER.MUTATION_KEYS.UPDATE,
})
