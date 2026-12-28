import type * as zod from "zod"

import type { searchZodSchemas } from "~/src/modules/_core/zod/search"
import type { lesson } from "~/src/modules/lesson/lesson.schema"
import type { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import type { getLesson } from "~/src/modules/lesson/use-cases/get-lesson"
import type { User } from "~/src/modules/user/user.types"

export interface Lesson {
  select: typeof lesson.$inferSelect
  insert: typeof lesson.$inferInsert
  page: Awaited<ReturnType<typeof getLesson>>
  detail: Lesson["page"]["lesson"]
  attachment: Lesson["detail"]["attachments"][number]
  viewer: Pick<User["select"], "emailVerified"> & { isStaff: boolean; ownsCourses?: boolean; userId: User["select"]["id"] }
  createLesson: zod.input<typeof lessonZodSchemas.createLesson>
  getLesson: zod.input<typeof lessonZodSchemas.getLesson>
  getLessonPlayback: zod.input<typeof lessonZodSchemas.getLessonPlayback>
  lessonForm: zod.input<typeof lessonZodSchemas.lessonForm>
  lessonIdInput: zod.input<typeof lessonZodSchemas.lessonIdInput>
  newLessonForm: zod.input<typeof lessonZodSchemas.newLessonForm>
  replaceLessonVideo: zod.input<typeof lessonZodSchemas.replaceLessonVideo>
  searchLessons: zod.input<typeof searchZodSchemas.localizedSearch>
  setLessonFormat: zod.input<typeof lessonZodSchemas.setLessonFormat>
  updateLesson: zod.input<typeof lessonZodSchemas.updateLesson>
}
