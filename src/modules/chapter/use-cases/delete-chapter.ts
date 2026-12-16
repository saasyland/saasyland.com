import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { CHAPTER_MUTATION_KEYS } from "~/src/modules/chapter/chapter.constants"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { attachmentObjectKeys, removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.objects"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { removeUploadObjects, uploadObjects } from "~/src/modules/video-upload/video-upload.objects"

export const deleteChapter = createServerFn({ method: "POST" })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: Chapter["deleteChapter"]) => chapterZodSchemas.deleteChapter.parse(input))
  .handler(async ({ data }) => {
    const lessons = eq(lesson.chapterId, data.chapterId)
    const [objectKeys, uploads] = await Promise.all([attachmentObjectKeys(lessons), uploadObjects(lessons)])
    const [row] = await db.delete(chapter).where(eq(chapter.id, data.chapterId)).returning({ id: chapter.id })

    if (row === undefined) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    await Promise.all([removeAttachmentObjects(objectKeys), removeUploadObjects(uploads)])

    return row
  })

export const deleteChapterMutation = mutationOptions({
  mutationFn: (data: Chapter["deleteChapter"]) => deleteChapter({ data }),
  mutationKey: CHAPTER_MUTATION_KEYS.DELETE,
})
