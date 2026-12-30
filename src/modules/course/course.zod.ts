import * as zod from "zod"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { jsonZodSchemas } from "~/src/modules/_core/zod/json"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { COURSE } from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS, coverEntries } from "~/src/modules/course/course.cover"
import type { course } from "~/src/modules/course/course.schema"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

import { repeatedBy } from "~/src/lib/collections/repeated-by"
import { formatOfType } from "~/src/lib/files/file-format"

const courseIdInput = zod.object({
  courseId: fieldsZodSchemas.id,
})

const localeInput = zod.object({
  locale: fieldsZodSchemas.locale,
})

const createCourse = zod.object({
  icon: zod.enum(COURSE.ICONS),
  kind: zod.enum(COURSE.KINDS),
  level: zod.enum(COURSE.LEVELS),
  outcomes: localizedTextZodSchemas.localizedList,
  prerequisites: localizedTextZodSchemas.localizedList,
  slug: fieldsZodSchemas.slug,
  status: zod.enum(COURSE.STATUSES),
  summary: localizedTextZodSchemas.localizedText,
  title: localizedTextZodSchemas.localizedText,
} satisfies ColumnFields<typeof course>)

const courseForm = createCourse.extend({
  outcomes: localizedTextZodSchemas.editableLocalizedList,
  prerequisites: localizedTextZodSchemas.editableLocalizedList,
})

const documentLink = zod.strictObject(lessonAttachmentZodSchemas.createLessonAttachment.omit({ lessonId: true }).shape)

const documentLesson = zod.strictObject({
  ...lessonZodSchemas.updateLesson.omit({ lessonId: true }).shape,
  format: lessonZodSchemas.createLesson.shape.format.optional(),
  links: zod.array(documentLink),
  videoId: fieldsZodSchemas.id.optional(),
})

const documentChapter = zod.strictObject({
  ...chapterZodSchemas.createChapter.omit({ courseId: true }).shape,
  lessons: zod.array(documentLesson),
})

const documentCourse = zod.strictObject({
  ...createCourse.shape,
  chapters: zod.array(documentChapter).superRefine((chapters, context) => {
    const slugs = chapters.flatMap(({ lessons }, chapter) =>
      lessons.map(({ slug }, lesson) => ({ path: [chapter, "lessons", lesson, "slug"], slug })),
    )

    for (const { path, slug } of repeatedBy({ items: slugs, key: (entry) => entry.slug })) {
      context.addIssue({ code: "custom", input: slug, message: "slugDuplicate", path })
    }
  }),
})

const courseDocument = zod.strictObject({
  courses: zod.array(documentCourse).superRefine((courses, context) => {
    const slugs = courses.map(({ slug }, course) => ({ path: [course, "slug"], slug }))

    for (const { path, slug } of repeatedBy({ items: slugs, key: (entry) => entry.slug })) {
      context.addIssue({ code: "custom", input: slug, message: "slugDuplicate", path })
    }
  }),
  format: zod.literal(COURSE.DOCUMENT.FORMAT, { error: "documentFormat" }),
  version: zod.literal(COURSE.DOCUMENT.VERSION, { error: "documentVersion" }),
})

const courseDocumentText = jsonZodSchemas.text(COURSE.DOCUMENT_INVALID.message).pipe(courseDocument)

const coverImage = fieldsZodSchemas.requiredFile.max(COURSE.LIMITS.coverMaxMegabytes * FILE_SIZE.BYTES_PER_MEGABYTE, {
  error: "coverTooLarge",
})

const courseCoverSource = zod.object({
  file: coverImage.mime(Object.values(COURSE.COVER.SOURCE_TYPES), { error: "coverTypeUnsupported" }),
})

const coverVariants = zod
  .array(zod.object({ image: coverImage, width: zod.literal(COURSE.COVER.WIDTHS) }))
  .transform((variants, context) => {
    const formats = new Set(variants.map(({ image }) => formatOfType({ contentType: image.type, formats: COURSE_COVER_FORMATS })))
    const [format] = formats

    if (format && formats.size === 1) {
      return { ...format, variants }
    }

    context.addIssue({ code: "custom", input: variants, message: "coverTypeUnsupported" })

    return zod.NEVER
  })

const uploadCourseCover = zod
  .instanceof(FormData)
  .transform((form) => coverEntries(form))
  .pipe(zod.object({ courseId: fieldsZodSchemas.id, variants: coverVariants }))
  .transform(({ courseId, variants }) => ({ courseId, ...variants }))

const deleteCourses = zod.object({
  courseIds: zod.array(fieldsZodSchemas.id).min(ZOD_FIELDS.MIN_LENGTH).max(PAGINATION.PAGE_SIZE.MAX),
})

const exportCourses = zod.object({
  courseId: fieldsZodSchemas.id.optional(),
})

const importCourses = zod.object({
  document: zod
    .string()
    .min(ZOD_FIELDS.MIN_LENGTH, { error: "documentRequired" })
    .max(COURSE.DOCUMENT_MAX_LENGTH, { error: "documentTooLarge" }),
  dryRun: zod.boolean(),
  removeMissing: zod.boolean(),
})

const importForm = importCourses.omit({ dryRun: true }).extend({ file: zod.file().optional() })

const getCourse = localeInput.extend({ slug: fieldsZodSchemas.slug } satisfies ColumnFields<typeof course>)

const courseFilters = zod.object({
  course: paginationZodSchemas.searchText.optional(),
  kind: paginationZodSchemas.choicesFilter(COURSE.KINDS).optional(),
  lessons: fieldsZodSchemas.numberRange.optional(),
  status: paginationZodSchemas.choicesFilter(COURSE.STATUSES).optional(),
  updatedAt: fieldsZodSchemas.dateRange.optional(),
})

const getCourses = paginationZodSchemas.gridRequest.extend({
  filters: courseFilters.default({}),
  sorting: paginationZodSchemas.sorting(COURSE.SORT_COLUMNS),
})

const moveCourse = courseIdInput.extend({ offset: zod.int() })

const updateCourse = createCourse.extend(courseIdInput.shape)

const curriculumChapter = zod.object({ chapterId: fieldsZodSchemas.id, lessonIds: zod.array(fieldsZodSchemas.id) })

const reorderCurriculum = courseIdInput.extend({ chapters: zod.array(curriculumChapter) })

export const courseZodSchemas = {
  courseCoverSource,
  courseDocument,
  courseDocumentText,
  courseForm,
  courseIdInput,
  createCourse,
  deleteCourses,
  exportCourses,
  getCourse,
  getCourses,
  importCourses,
  importForm,
  localeInput,
  moveCourse,
  reorderCurriculum,
  updateCourse,
  uploadCourseCover,
}
