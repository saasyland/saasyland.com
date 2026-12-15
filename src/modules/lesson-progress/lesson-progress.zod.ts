import * as zod from "zod"

import { periodSchema } from "~/src/modules/_core/utils/time-series"
import { idField } from "~/src/modules/_core/utils/zod-fields"

const saveLessonProgress = zod.object({
  completed: zod.boolean(),
  lessonId: idField,
  positionMs: zod.int().nonnegative(),
})

const getNewLearners = periodSchema

export const lessonProgressZodSchemas = {
  getNewLearners,
  saveLessonProgress,
}
