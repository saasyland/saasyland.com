import * as zod from "zod"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { editableLocalizedListSchema, localizedListSchema, localizedTextSchema } from "~/src/modules/_core/utils/localized-text"
import { choiceOf, paginationSchema, searchTextField, sortingOf } from "~/src/modules/_core/utils/pagination"
import { localizedSearchSchema } from "~/src/modules/_core/utils/search"
import { dateRangeField, idField, localeField, numberRangeField, slugField } from "~/src/modules/_core/utils/zod-fields"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import {
  COURSE_DOCUMENT,
  COURSE_DOCUMENT_MAX_LENGTH,
  COURSE_ICONS,
  COURSE_KINDS,
  COURSE_LEVELS,
  COURSE_SORT_COLUMNS,
  COURSE_STATUSES,
} from "~/src/modules/course/course.constants"
import {
  COURSE_COVER_FORMATS,
  COURSE_COVER_MAX_BYTES,
  COURSE_COVER_SOURCE_TYPES,
  COURSE_COVER_WIDTHS,
  coverEntries,
} from "~/src/modules/course/course.cover"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

import { formatOfType } from "~/src/lib/file-format"

const courseIdInput = zod.object({
  courseId: idField,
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

const createCourse = courseFields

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
  chapters: zod.array(documentChapter),
})

interface SlugEntry {
  readonly path: (number | string)[]
  readonly slug: string
}

const repeatedSlugs = (entries: readonly SlugEntry[]): SlugEntry[] =>
  entries.filter((entry, index) => entries.findIndex(({ slug }) => slug === entry.slug) !== index)

const courseSlugs = (courses: readonly zod.output<typeof documentCourse>[]): SlugEntry[] =>
  courses.map((course, courseIndex) => ({ path: ["courses", courseIndex, "slug"], slug: course.slug }))

const lessonSlugs = ({
  course,
  courseIndex,
}: {
  readonly course: zod.output<typeof documentCourse>
  readonly courseIndex: number
}): SlugEntry[] =>
  course.chapters.flatMap((chapter, chapterIndex) =>
    chapter.lessons.map((lesson, lessonIndex) => ({
      path: ["courses", courseIndex, "chapters", chapterIndex, "lessons", lessonIndex, "slug"],
      slug: lesson.slug,
    })),
  )

const courseDocument = zod
  .strictObject({
    courses: zod.array(documentCourse),
    format: zod.literal(COURSE_DOCUMENT.FORMAT, { error: "documentFormat" }),
    version: zod.literal(COURSE_DOCUMENT.VERSION, { error: "documentVersion" }),
  })
  .superRefine(({ courses }, context) => {
    const repeated = [
      ...repeatedSlugs(courseSlugs(courses)),
      ...courses.flatMap((course, courseIndex) => repeatedSlugs(lessonSlugs({ course, courseIndex }))),
    ]

    for (const { path, slug } of repeated) {
      context.addIssue({ code: "custom", input: slug, message: "slugDuplicate", path })
    }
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
    const [format, ...otherFormats] = new Set(
      variants.map(({ image }) => formatOfType({ contentType: image.type, formats: COURSE_COVER_FORMATS })),
    )
    if (!format || otherFormats.length > 0) {
      context.addIssue({ code: "custom", input: variants, message: "coverTypeUnsupported" })

      return zod.NEVER
    }

    return { ...format, variants }
  })

const uploadCourseCover = zod
  .instanceof(FormData)
  .transform((form) => coverEntries(form))
  .pipe(zod.object({ courseId: idField, variants: coverVariants }))
  .transform(({ courseId, variants }) => ({ courseId, ...variants }))

const removeCourseCover = courseIdInput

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

const getCatalogue = zod.object({
  locale: localeField,
})

const getCurrentCourses = zod.object({
  locale: localeField,
})

const getCourse = zod.object({
  locale: localeField,
  slug: slugField,
})

const getCourseEditor = courseIdInput

const getCourseShowcase = zod.object({
  locale: localeField,
})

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

const searchCourses = localizedSearchSchema

const curriculumChapter = zod.object({ chapterId: idField, lessonIds: zod.array(idField) })

const reorderCurriculum = zod.object({
  chapters: zod.array(curriculumChapter),
  courseId: idField,
})

export const courseZodSchemas = {
  courseCoverSource,
  courseDocument,
  courseForm,
  createCourse,
  deleteCourses,
  exportCourses,
  getCatalogue,
  getCourse,
  getCourseEditor,
  getCourseShowcase,
  getCourses,
  getCurrentCourses,
  importCourses,
  moveCourse,
  removeCourseCover,
  reorderCurriculum,
  searchCourses,
  updateCourse,
  uploadCourseCover,
}
