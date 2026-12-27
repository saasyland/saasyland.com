import * as zod from "zod"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { editableLocalizedListSchema, localizedListSchema, localizedTextSchema } from "~/src/modules/_core/utils/localized-text"
import { choiceOf, paginationSchema, searchTextField, sortingOf } from "~/src/modules/_core/utils/pagination"
import { localizedSearchSchema } from "~/src/modules/_core/utils/search"
import { dateRangeField, idField, localeField, numberRangeField, slugField } from "~/src/modules/_core/utils/zod-fields"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import {
  COURSE_COVER_MAX_BYTES,
  COURSE_COVER_SOURCE_TYPES,
  COURSE_COVER_WIDTHS,
  COURSE_DOCUMENT,
  COURSE_DOCUMENT_MAX_LENGTH,
  COURSE_ICONS,
  COURSE_KINDS,
  COURSE_LEVELS,
  COURSE_SORT_COLUMNS,
  COURSE_STATUSES,
} from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS, coverEntries } from "~/src/modules/course/course.cover"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

import { repeatedBy } from "~/src/lib/collections/repeated-by"
import { formatOfType } from "~/src/lib/files/file-format"

const courseIdInput = zod.object({
  courseId: idField,
})

const localeInput = zod.object({
  locale: localeField,
})

const courseFields = zod.object({
  icon: zod.enum(COURSE_ICONS),
  kind: zod.enum(COURSE_KINDS),
  level: zod.enum(COURSE_LEVELS),
  outcomes: localizedListSchema,
  prerequisites: localizedListSchema,
  slug: slugField,
  status: zod.enum(COURSE_STATUSES),
  summary: localizedTextSchema,
  title: localizedTextSchema,
})

const courseForm = courseFields.extend({ outcomes: editableLocalizedListSchema, prerequisites: editableLocalizedListSchema })

const documentLink = zod.strictObject(lessonAttachmentZodSchemas.createLessonAttachment.omit({ lessonId: true }).shape)

const documentLesson = zod.strictObject({
  ...lessonZodSchemas.updateLesson.omit({ lessonId: true }).shape,
  format: lessonZodSchemas.createLesson.shape.format.optional(),
  links: zod.array(documentLink),
  videoId: idField.optional(),
})

const documentChapter = zod.strictObject({
  ...chapterZodSchemas.createChapter.omit({ courseId: true }).shape,
  lessons: zod.array(documentLesson),
})

const documentCourse = zod.strictObject({
  ...courseFields.shape,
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
  format: zod.literal(COURSE_DOCUMENT.FORMAT, { error: "documentFormat" }),
  version: zod.literal(COURSE_DOCUMENT.VERSION, { error: "documentVersion" }),
})

const coverImage = zod
  .file({ error: "fileRequired" })
  .min(MIN_FIELD_LENGTH, { error: "fileRequired" })
  .max(COURSE_COVER_MAX_BYTES, { error: "coverTooLarge" })

const courseCoverSource = zod.object({
  file: coverImage.mime(Object.values(COURSE_COVER_SOURCE_TYPES), { error: "coverTypeUnsupported" }),
})

const coverVariants = zod
  .array(zod.object({ image: coverImage, width: zod.literal(COURSE_COVER_WIDTHS) }))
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
  .pipe(zod.object({ courseId: idField, variants: coverVariants }))
  .transform(({ courseId, variants }) => ({ courseId, ...variants }))

const deleteCourses = zod.object({
  courseIds: zod.array(idField).min(MIN_FIELD_LENGTH).max(MAX_PAGE_SIZE),
})

const exportCourses = zod.object({
  courseId: idField.optional(),
})

const importCourses = zod.object({
  document: zod
    .string()
    .min(MIN_FIELD_LENGTH, { error: "documentRequired" })
    .max(COURSE_DOCUMENT_MAX_LENGTH, { error: "documentTooLarge" }),
  dryRun: zod.boolean(),
  removeMissing: zod.boolean(),
})

const importForm = importCourses.omit({ dryRun: true }).extend({ file: zod.file().optional() })

const getCourse = localeInput.extend({ slug: slugField })

const courseFilters = zod.object({
  course: searchTextField.optional(),
  kind: zod.array(choiceOf(COURSE_KINDS)).max(COURSE_KINDS.length).optional(),
  lessons: numberRangeField.optional(),
  status: zod.array(choiceOf(COURSE_STATUSES)).max(COURSE_STATUSES.length).optional(),
  updatedAt: dateRangeField.optional(),
})

const getCourses = paginationSchema.extend({
  filters: courseFilters.default({}),
  search: searchTextField.default(""),
  sorting: sortingOf(COURSE_SORT_COLUMNS),
})

const moveCourse = courseIdInput.extend({ offset: zod.int() })

const updateCourse = courseFields.extend(courseIdInput.shape)

const curriculumChapter = zod.object({ chapterId: idField, lessonIds: zod.array(idField) })

const reorderCurriculum = zod.object({
  chapters: zod.array(curriculumChapter),
  courseId: idField,
})

export const courseZodSchemas = {
  courseCoverSource,
  courseDocument,
  courseForm,
  createCourse: courseFields,
  deleteCourses,
  exportCourses,
  getCatalogue: localeInput,
  getCourse,
  getCourseEditor: courseIdInput,
  getCourseShowcase: localeInput,
  getCourses,
  getCurrentCourses: localeInput,
  importCourses,
  importForm,
  moveCourse,
  removeCourseCover: courseIdInput,
  reorderCurriculum,
  searchCourses: localizedSearchSchema,
  updateCourse,
  uploadCourseCover,
}
