import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"
import type { BatchItem } from "drizzle-orm/batch"
import type * as zod from "zod"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { COURSE } from "~/src/modules/course/course.constants"
import { coverObjectKeys } from "~/src/modules/course/course.cover"
import { placeCourses } from "~/src/modules/course/course.placement"
import { course } from "~/src/modules/course/course.schema"
import { readCourseRows } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { attachedLinks, fileObjectKeys, removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.server"
import type { Video } from "~/src/modules/video/video.types"

import { compareRows } from "~/src/lib/collections/compare-rows"
import { omit } from "~/src/lib/collections/omit"
import { attempt } from "~/src/lib/errors/result"

const pathOf = (path: readonly PropertyKey[]): string => path.map(String).join(".")

const problemsOf = (issue: zod.core.$ZodIssue) => {
  if (issue.code === "unrecognized_keys") {
    return issue.keys.map((key) => ({ message: "keyUnknown", path: pathOf([...issue.path, key]) }))
  }

  return [{ message: issue.message, path: pathOf(issue.path) }]
}

const checkCourseDocument = (json: unknown) => {
  const result = courseZodSchemas.courseDocument.safeParse(json)
  if (result.success) {
    return { document: result.data, outcome: COURSE.IMPORT.VALID } as const
  }

  const problems = result.error.issues.flatMap((issue) => problemsOf(issue))

  return { outcome: COURSE.IMPORT.INVALID, problemCount: problems.length, problems: problems.slice(0, COURSE.IMPORT_PROBLEMS_MAX) } as const
}

export const readCourseDocument = (text: string) => {
  const json = attempt((): unknown => JSON.parse(text))

  if (json.ok) {
    return checkCourseDocument(json.value)
  }

  return { outcome: COURSE.IMPORT.INVALID, problemCount: 1, problems: [COURSE.DOCUMENT_INVALID] } as const
}

interface TableComparison<TRow, TWanted> {
  readonly removeMissing: boolean
  readonly rows: readonly TRow[]
  readonly wanted: readonly TWanted[]
}

const planCourses = ({ removeMissing, rows, wanted }: TableComparison<Course["savedCourse"], Course["placement"]["courses"][number]>) => {
  const changes = compareRows({ removeMissing, rows, wanted })
  const firstPosition = nextPosition(rows)

  return {
    ...changes,
    removals: changes.remove.map(({ id }) => db.delete(course).where(eq(course.id, id))),
    writes: [
      ...changes.create.map(({ fields, id }, index) => db.insert(course).values({ ...fields, id, position: firstPosition + index })),
      ...changes.update.map(({ fields, id }) => db.update(course).set(fields).where(eq(course.id, id))),
    ],
  }
}

const planChapters = ({ removeMissing, rows, wanted }: TableComparison<Chapter["select"], Course["placement"]["chapters"][number]>) => {
  const changes = compareRows({ removeMissing, rows, wanted })

  return {
    ...changes,
    removals: changes.remove.map(({ id }) => db.delete(chapter).where(eq(chapter.id, id))),
    writes: [
      ...changes.create.map(({ courseId, fields, id, position }) => db.insert(chapter).values({ ...fields, courseId, id, position })),
      ...changes.update.map(({ fields, id }) => db.update(chapter).set(fields).where(eq(chapter.id, id))),
    ],
  }
}

const planLessons = ({
  moved,
  removeMissing,
  rows,
  wanted,
}: Pick<Course["placement"], "moved"> & TableComparison<Course["savedLesson"], Course["placement"]["lessons"][number]>) => {
  const changes = compareRows({ removeMissing, rows, wanted })

  return {
    ...changes,
    removals: changes.remove.map(({ id }) => db.delete(lesson).where(eq(lesson.id, id))),
    writes: [
      ...changes.create.map(({ courseId, fields, id }) => db.insert(lesson).values({ ...fields, courseId, id })),
      ...changes.update.map(({ fields, id }) => db.update(lesson).set(fields).where(eq(lesson.id, id))),
      ...moved.map(({ id, position }) => db.update(lesson).set({ position }).where(eq(lesson.id, id))),
    ],
  }
}

const planLinks = ({ removeMissing, rows, wanted }: TableComparison<LessonAttachment["select"], Course["placement"]["links"][number]>) => {
  const changes = compareRows({ removeMissing, rows, wanted })

  return {
    ...changes,
    removals: changes.remove.map(({ id }) => db.delete(lessonAttachment).where(eq(lessonAttachment.id, id))),
    writes: [
      ...changes.create.map(({ fields, id, lessonId, position }) =>
        db.insert(lessonAttachment).values({ ...fields, id, kind: LESSON_ATTACHMENT.KIND.LINK, lessonId, position }),
      ),
      ...changes.update.map(({ fields, id }) => db.update(lessonAttachment).set(fields).where(eq(lessonAttachment.id, id))),
    ],
  }
}

const missingVideos = ({ courses, videoIds }: Pick<Course["document"], "courses"> & Pick<Course["saved"], "videoIds">) => {
  const videos = courses.flatMap((entry) =>
    entry.chapters.flatMap(({ lessons }) =>
      lessons.flatMap(({ slug, videoId }) => (videoId ? { course: entry.slug, lesson: slug, videoId } : [])),
    ),
  )

  return videos.filter(({ videoId }) => !videoIds.has(videoId))
}

const withoutMissingVideos = ({
  lessons,
  missingVideoIds,
}: Pick<Course["placement"], "lessons"> & {
  readonly missingVideoIds: ReadonlySet<Video["select"]["id"]>
}): Course["placement"]["lessons"] =>
  lessons.map((entry) => {
    const { videoId } = entry.fields

    return videoId && missingVideoIds.has(videoId) ? { ...entry, fields: omit({ keys: ["videoId"], object: entry.fields }) } : entry
  })

const tallyOf = ({
  cascaded,
  changes: { create, keep, remove, unchanged, update },
}: {
  readonly cascaded: readonly object[]
  readonly changes: Omit<ReturnType<typeof compareRows>, "matched">
}) => ({
  create: create.length,
  keep: keep.length,
  remove: remove.length + cascaded.length,
  unchanged: unchanged.length,
  update: update.length,
})

export const planCourseImport = async ({
  document,
  removeMissing,
}: {
  readonly document: Course["document"]
  readonly removeMissing: boolean
}) => {
  const saved = await readCourseRows()
  const placement = placeCourses({ courses: document.courses, removeMissing, rows: saved.courses })
  const warnings = missingVideos({ courses: document.courses, videoIds: saved.videoIds })
  const missingVideoIds = new Set(warnings.map(({ videoId }) => videoId))

  const courses = planCourses({ removeMissing, rows: saved.courses, wanted: placement.courses })
  const chapters = planChapters({
    removeMissing,
    rows: courses.matched.flatMap((row) => row.chapters),
    wanted: placement.chapters,
  })
  const lessons = planLessons({
    moved: placement.moved,
    removeMissing,
    rows: courses.matched.flatMap((row) => row.lessons),
    wanted: withoutMissingVideos({ lessons: placement.lessons, missingVideoIds }),
  })
  const links = planLinks({
    removeMissing,
    rows: lessons.matched.flatMap((row) => attachedLinks(row.attachments)),
    wanted: placement.links,
  })

  const lessonsOfRemovedCourses = courses.remove.flatMap((row) => row.lessons)
  const removedLessons = [...lessons.remove, ...lessonsOfRemovedCourses]
  const attachments = removedLessons.flatMap((row) => row.attachments)

  return {
    objectKeys: [...courses.remove.flatMap(({ cover }) => (cover ? coverObjectKeys(cover) : [])), ...fileObjectKeys(attachments)],
    removals: [...links.removals, ...lessons.removals, ...chapters.removals, ...courses.removals],
    tallies: {
      chapters: tallyOf({ cascaded: courses.remove.flatMap((row) => row.chapters), changes: chapters }),
      courses: tallyOf({ cascaded: [], changes: courses }),
      lessons: tallyOf({ cascaded: lessonsOfRemovedCourses, changes: lessons }),
      links: tallyOf({ cascaded: attachedLinks(attachments), changes: links }),
    },
    uploads: removedLessons.flatMap((row) => row.uploads),
    warnings,
    writes: [...courses.writes, ...chapters.writes, ...lessons.writes, ...links.writes],
  }
}

export const applyCourseImport = async (plan: Awaited<ReturnType<typeof planCourseImport>>): Promise<void> => {
  const [first, ...rest]: BatchItem<"sqlite">[] = [...plan.writes, ...plan.removals]

  if (first) {
    await db.batch([first, ...rest])
    await Promise.all([removeAttachmentObjects(plan.objectKeys), removeUploadObjects(plan.uploads)])
  }
}

export const importSummary = (plan: Awaited<ReturnType<typeof planCourseImport>>) => ({
  changes: plan.writes.length + plan.removals.length,
  files: plan.objectKeys.length + plan.uploads.length,
  outcome: COURSE.IMPORT.VALID,
  tallies: plan.tallies,
  warnings: plan.warnings,
})
