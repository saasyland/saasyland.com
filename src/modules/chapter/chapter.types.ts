import type * as zod from "zod"

import type { chapter } from "~/src/modules/chapter/chapter.schema"
import type { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"

export interface Chapter {
  select: typeof chapter.$inferSelect
  insert: typeof chapter.$inferInsert
  chapterForm: zod.input<typeof chapterZodSchemas.chapterForm>
  chapterIdInput: zod.input<typeof chapterZodSchemas.chapterIdInput>
  createChapter: zod.input<typeof chapterZodSchemas.createChapter>
  updateChapter: zod.input<typeof chapterZodSchemas.updateChapter>
}
