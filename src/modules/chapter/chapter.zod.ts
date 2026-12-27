import * as zod from "zod"

import { localizedTextSchema, optionalLocalizedTextSchema } from "~/src/modules/_core/utils/localized-text"
import { idField } from "~/src/modules/_core/utils/zod-fields"

const chapterIdInput = zod.object({
  chapterId: idField,
})

const chapterForm = zod.object({
  summary: optionalLocalizedTextSchema,
  title: localizedTextSchema,
})

const createChapter = chapterForm.extend({ courseId: idField })

const updateChapter = chapterForm.extend(chapterIdInput.shape)

export const chapterZodSchemas = {
  chapterForm,
  createChapter,
  deleteChapter: chapterIdInput,
  updateChapter,
}
