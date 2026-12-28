import * as zod from "zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import type { chapter } from "~/src/modules/chapter/chapter.schema"

const chapterIdInput = zod.object({
  chapterId: fieldsZodSchemas.id,
})

const chapterForm = zod.object({
  summary: localizedTextZodSchemas.optionalLocalizedText,
  title: localizedTextZodSchemas.localizedText,
} satisfies ColumnFields<typeof chapter>)

const createChapter = chapterForm.extend({ courseId: fieldsZodSchemas.id } satisfies ColumnFields<typeof chapter>)

const updateChapter = chapterForm.extend(chapterIdInput.shape)

export const chapterZodSchemas = {
  chapterForm,
  chapterIdInput,
  createChapter,
  updateChapter,
}
