import * as zod from "zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import type { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"

const completedLessons = zod.object({ completed: zod.int().nonnegative(), total: zod.int().nonnegative() })

const saveLessonProgress = zod
  .object({ lessonId: fieldsZodSchemas.id, positionMs: zod.int().nonnegative() } satisfies ColumnFields<typeof lessonProgress>)
  .extend({ completed: zod.boolean() })

export const lessonProgressZodSchemas = {
  completedLessons,
  saveLessonProgress,
}
