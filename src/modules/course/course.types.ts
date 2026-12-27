import type { DropPosition } from "react-aria-components"
import type * as zod from "zod"

import type { CURRICULUM_ROW } from "~/src/modules/course/course.constants"
import type { placeCourses } from "~/src/modules/course/course.placement"
import type { readCourseRows } from "~/src/modules/course/course.rows"
import type { course } from "~/src/modules/course/course.schema"
import type { courseZodSchemas } from "~/src/modules/course/course.zod"
import type { getCatalogue } from "~/src/modules/course/use-cases/get-catalogue"
import type { getCourse } from "~/src/modules/course/use-cases/get-course"
import type { getCourseEditor } from "~/src/modules/course/use-cases/get-course-editor"
import type { getCourseShowcase } from "~/src/modules/course/use-cases/get-course-showcase"
import type { getCourses } from "~/src/modules/course/use-cases/get-courses"
import type { getCurrentCourses } from "~/src/modules/course/use-cases/get-current-courses"
import type { importCourses } from "~/src/modules/course/use-cases/import-courses"

export interface Course {
  select: typeof course.$inferSelect
  insert: typeof course.$inferInsert
  catalogue: Awaited<ReturnType<typeof getCatalogue>>
  catalogueCourse: Course["catalogue"]["courses"][number]
  page: Awaited<ReturnType<typeof getCourse>>
  pageLesson: Course["page"]["chapters"][number]["lessons"][number]
  showcase: Awaited<ReturnType<typeof getCourseShowcase>>
  editor: Awaited<ReturnType<typeof getCourseEditor>>
  editorChapter: Course["editor"]["chapters"][number]
  editorLesson: Course["editorChapter"]["lessons"][number]
  editorAttachment: Course["editorLesson"]["attachments"][number]
  curriculumDrop: { readonly dropPosition: DropPosition; readonly id: Course["curriculumRow"]["id"] }
  curriculumMove: { readonly drop: Course["curriculumDrop"]; readonly moved: Course["curriculumRow"]["id"] }
  curriculumRow:
    | {
        readonly chapter: Course["editorChapter"]
        readonly id: Course["editorChapter"]["id"]
        readonly kind: typeof CURRICULUM_ROW.CHAPTER
      }
    | {
        readonly id: Course["editorLesson"]["id"]
        readonly kind: typeof CURRICULUM_ROW.LESSON
        readonly lesson: Course["editorLesson"]
        readonly number: number
      }
  listRow: Awaited<ReturnType<typeof getCourses>>["rows"][number]
  currentCourse: Awaited<ReturnType<typeof getCurrentCourses>>["courses"][number]
  importResult: Awaited<ReturnType<typeof importCourses>>
  document: zod.output<typeof courseZodSchemas.courseDocument>
  documentCourse: Course["document"]["courses"][number]
  documentLesson: Course["documentCourse"]["chapters"][number]["lessons"][number]
  placement: ReturnType<typeof placeCourses>
  saved: Awaited<ReturnType<typeof readCourseRows>>
  savedCourse: Course["saved"]["courses"][number]
  savedLesson: Course["savedCourse"]["lessons"][number]
  courseCoverSource: zod.input<typeof courseZodSchemas.courseCoverSource>
  courseDocument: zod.input<typeof courseZodSchemas.courseDocument>
  courseForm: zod.input<typeof courseZodSchemas.courseForm>
  createCourse: zod.input<typeof courseZodSchemas.createCourse>
  deleteCourses: zod.input<typeof courseZodSchemas.deleteCourses>
  exportCourses: zod.input<typeof courseZodSchemas.exportCourses>
  getCatalogue: zod.input<typeof courseZodSchemas.getCatalogue>
  getCourse: zod.input<typeof courseZodSchemas.getCourse>
  getCourseEditor: zod.input<typeof courseZodSchemas.getCourseEditor>
  getCourseShowcase: zod.input<typeof courseZodSchemas.getCourseShowcase>
  getCourses: zod.input<typeof courseZodSchemas.getCourses>
  getCurrentCourses: zod.input<typeof courseZodSchemas.getCurrentCourses>
  courseFilters: zod.output<typeof courseZodSchemas.getCourses>["filters"]
  importCourses: zod.input<typeof courseZodSchemas.importCourses>
  importForm: zod.input<typeof courseZodSchemas.importForm>
  moveCourse: zod.input<typeof courseZodSchemas.moveCourse>
  searchCourses: zod.input<typeof courseZodSchemas.searchCourses>
  removeCourseCover: zod.input<typeof courseZodSchemas.removeCourseCover>
  reorderCurriculum: zod.input<typeof courseZodSchemas.reorderCurriculum>
  updateCourse: zod.input<typeof courseZodSchemas.updateCourse>
  uploadCourseCover: zod.input<typeof courseZodSchemas.uploadCourseCover>
}
