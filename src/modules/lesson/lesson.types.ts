import type * as zod from "zod"

import type { lesson } from "~/src/modules/lesson/lesson.schema"
import type { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import type { getLesson } from "~/src/modules/lesson/use-cases/get-lesson"

export interface Lesson {
  select: typeof lesson.$inferSelect
  insert: typeof lesson.$inferInsert
  page: Awaited<ReturnType<typeof getLesson>>
  detail: Lesson["page"]["lesson"]
  attachment: Lesson["detail"]["attachments"][number]
  createLesson: zod.input<typeof lessonZodSchemas.createLesson>
  deleteLesson: zod.input<typeof lessonZodSchemas.deleteLesson>
  getLesson: zod.input<typeof lessonZodSchemas.getLesson>
  getLessonPlayback: zod.input<typeof lessonZodSchemas.getLessonPlayback>
  getLessonTitle: zod.input<typeof lessonZodSchemas.getLessonTitle>
  lessonForm: zod.input<typeof lessonZodSchemas.lessonForm>
  newLessonForm: zod.input<typeof lessonZodSchemas.newLessonForm>
  removeLessonVideo: zod.input<typeof lessonZodSchemas.removeLessonVideo>
  replaceLessonVideo: zod.input<typeof lessonZodSchemas.replaceLessonVideo>
  searchLessons: zod.input<typeof lessonZodSchemas.searchLessons>
  setLessonFormat: zod.input<typeof lessonZodSchemas.setLessonFormat>
  updateLesson: zod.input<typeof lessonZodSchemas.updateLesson>
}
