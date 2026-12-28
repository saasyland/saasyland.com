import * as zod from "zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { lesson } from "~/src/modules/lesson/lesson.schema"

import { parseClock } from "~/src/lib/time/duration"

const lessonIdInput = zod.object({
  lessonId: fieldsZodSchemas.id,
})

const momentTime = zod
  .string()
  .transform(parseClock)
  .pipe(zod.number({ error: "timeInvalid" }).max(LESSON.KEY_MOMENT_MAX_SECONDS, { error: "timeInvalid" }))

const keyMoment = zod
  .object({ at: momentTime, label: localizedTextZodSchemas.localizedText })
  .transform(({ at, label }) => ({ label, seconds: at }))

const keyMomentDraft = zod
  .object({
    at: zod.string().refine((clock) => momentTime.safeParse(clock).success, { error: "timeInvalid" }),
    id: zod.string(),
    label: localizedTextZodSchemas.localizedText,
  })
  .transform(({ at, label }) => ({ at, label }))

const lessonFields = zod.object({
  access: zod.enum(LESSON.ACCESS_LEVELS),
  slug: fieldsZodSchemas.slug,
  status: zod.enum(LESSON.STATUSES),
  summary: localizedTextZodSchemas.localizedText,
  title: localizedTextZodSchemas.localizedText,
} satisfies ColumnFields<typeof lesson>)

const lessonContent = zod.object({
  description: zod.partialRecord(
    fieldsZodSchemas.locale,
    zod.string().trim().max(LESSON.DESCRIPTION_MAX_LENGTH, { error: "descriptionTooLong" }),
  ),
  keyMoments: zod
    .array(keyMoment)
    .max(LESSON.KEY_MOMENTS_MAX_ITEMS, { error: "tooManyKeyMoments" })
    .transform((moments) => moments.toSorted((first, second) => first.seconds - second.seconds)),
} satisfies ColumnFields<typeof lesson>)

const lessonFormat = zod.enum(LESSON.FORMATS)

const createLesson = lessonFields.extend({ chapterId: fieldsZodSchemas.id, format: lessonFormat } satisfies ColumnFields<typeof lesson>)

const newLessonForm = createLesson.omit({ chapterId: true }).extend({ recording: zod.file().optional() })

const getLessonPlayback = zod.object({
  courseSlug: fieldsZodSchemas.slug,
  lessonSlug: fieldsZodSchemas.slug,
})

const getLesson = getLessonPlayback.extend({
  locale: fieldsZodSchemas.locale,
  preload: zod.boolean().default(false),
})

const replaceLessonVideo = lessonIdInput.extend({ videoId: fieldsZodSchemas.id } satisfies ColumnFields<typeof lesson>)

const setLessonFormat = lessonIdInput.extend({ format: lessonFormat } satisfies ColumnFields<typeof lesson>)

const updateLesson = lessonFields.extend(lessonContent.shape).extend(lessonIdInput.shape)

const lessonForm = lessonFields.extend({
  description: lessonContent.shape.description,
  keyMoments: zod.array(keyMomentDraft).max(LESSON.KEY_MOMENTS_MAX_ITEMS, { error: "tooManyKeyMoments" }),
})

export const lessonZodSchemas = {
  createLesson,
  getLesson,
  getLessonPlayback,
  lessonForm,
  lessonIdInput,
  newLessonForm,
  replaceLessonVideo,
  setLessonFormat,
  updateLesson,
}
