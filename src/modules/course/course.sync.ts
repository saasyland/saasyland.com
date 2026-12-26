import { type SQL, and, eq, getTableColumns, inArray, ne, notInArray, sql } from "drizzle-orm"
import type { SQLiteTable } from "drizzle-orm/sqlite-core"
import type { SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy"

import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"

const isPublished = eq(course.status, COURSE_STATUS.PUBLISHED)
const isLink = eq(lessonAttachment.kind, LESSON_ATTACHMENT_KIND.LINK)
const isFile = eq(lessonAttachment.kind, LESSON_ATTACHMENT_KIND.FILE)

const idsOf = (rows: readonly { readonly id: string }[]): string[] => rows.map(({ id }) => id)

const incomingColumns = ({ kept, table }: { readonly kept?: string; readonly table: SQLiteTable }): Record<string, SQL> => {
  const columns = Object.entries(getTableColumns(table)).filter(([key]) => key !== kept)

  return Object.fromEntries(columns.map(([key, { name }]) => [key, sql`excluded.${sql.identifier(name)}`]))
}

const readCatalogue = async (source: SqliteRemoteDatabase) => {
  const publishedIds = source.select({ id: course.id }).from(course).where(isPublished)
  const ofPublished = inArray(lesson.courseId, publishedIds)
  const lessonIds = source.select({ id: lesson.id }).from(lesson).where(ofPublished)
  const isAttached = inArray(lessonAttachment.lessonId, lessonIds)

  const [courses, chapters, lessons, links, files, retired] = await source.batch([
    source.select().from(course).where(isPublished),
    source.select().from(chapter).where(inArray(chapter.courseId, publishedIds)),
    source.select().from(lesson).where(ofPublished),
    source.select().from(lessonAttachment).where(and(isAttached, isLink)),
    source.select({ id: lessonAttachment.id }).from(lessonAttachment).where(and(isAttached, isFile)),
    source.select({ id: course.id }).from(course).where(ne(course.status, COURSE_STATUS.PUBLISHED)),
  ])

  return { chapters, courses, files, lessons, links, retired }
}

type Catalogue = Awaited<ReturnType<typeof readCatalogue>>

interface CatalogueCopy {
  readonly catalogue: Catalogue
  readonly target: SqliteRemoteDatabase
}

const refuseTakenSlug = async ({ catalogue: { courses }, target }: CatalogueCopy): Promise<void> => {
  const slugs = courses.map(({ slug }) => slug)
  const isOther = notInArray(course.id, idsOf(courses))

  const [taken] = await target
    .select({ id: course.id, slug: course.slug })
    .from(course)
    .where(and(inArray(course.slug, slugs), isOther))

  if (taken) {
    throw new Error(
      `The course ${taken.slug} (${taken.id}) has the slug of a published course with another id. Delete it, then run this again.`,
    )
  }
}

const removals = ({ catalogue: { chapters, courses, lessons, links, retired }, target }: CatalogueCopy) => {
  const courseIds = idsOf(courses)
  const ofCopied = inArray(lesson.courseId, courseIds)
  const lessonIds = target.select({ id: lesson.id }).from(lesson).where(ofCopied)

  const isRetired = inArray(course.id, idsOf(retired))
  const isGoneLink = and(isLink, inArray(lessonAttachment.lessonId, lessonIds), notInArray(lessonAttachment.id, idsOf(links)))
  const isGoneLesson = and(ofCopied, notInArray(lesson.id, idsOf(lessons)))
  const isGoneChapter = and(inArray(chapter.courseId, courseIds), notInArray(chapter.id, idsOf(chapters)))

  return [
    target.delete(course).where(isRetired).returning({ id: course.id }),
    target.delete(lessonAttachment).where(isGoneLink).returning({ id: lessonAttachment.id }),
    target.delete(lesson).where(isGoneLesson).returning({ id: lesson.id }),
    target.delete(chapter).where(isGoneChapter).returning({ id: chapter.id }),
  ] as const
}

const upserts = ({ catalogue: { chapters, courses, lessons, links }, target }: CatalogueCopy) => {
  const courseColumns = incomingColumns({ kept: "cover", table: course })
  const chapterColumns = incomingColumns({ table: chapter })
  const lessonColumns = incomingColumns({ kept: "videoId", table: lesson })
  const linkColumns = incomingColumns({ table: lessonAttachment })

  return [
    ...courses.map((row) =>
      target
        .insert(course)
        .values({ ...row, cover: sql`null` })
        .onConflictDoUpdate({ set: courseColumns, target: course.id }),
    ),
    ...chapters.map((row) => target.insert(chapter).values(row).onConflictDoUpdate({ set: chapterColumns, target: chapter.id })),
    ...lessons.map((row) =>
      target
        .insert(lesson)
        .values({ ...row, videoId: sql`null` })
        .onConflictDoUpdate({ set: lessonColumns, target: lesson.id }),
    ),
    ...links.map((row) =>
      target.insert(lessonAttachment).values(row).onConflictDoUpdate({ set: linkColumns, target: lessonAttachment.id }),
    ),
  ]
}

const refuseMissingRows = async ({ catalogue: { chapters, courses, lessons, links }, target }: CatalogueCopy): Promise<void> => {
  const courseIds = idsOf(courses)
  const linkIds = idsOf(links)
  const found = await Promise.all([
    target.$count(course, inArray(course.id, courseIds)),
    target.$count(chapter, inArray(chapter.courseId, courseIds)),
    target.$count(lesson, inArray(lesson.courseId, courseIds)),
    target.$count(lessonAttachment, inArray(lessonAttachment.id, linkIds)),
  ])

  const held = found.join(", ")
  const expected = [courses, chapters, lessons, links].map(({ length }) => length).join(", ")

  if (held === expected) {
    return
  }

  throw new Error(`The target holds ${held} of the copied courses, chapters, lessons and links instead of ${expected}. Run this again.`)
}

export const syncCourses = async ({ source, target }: { readonly source: SqliteRemoteDatabase; readonly target: SqliteRemoteDatabase }) => {
  const catalogue = await readCatalogue(source)
  await refuseTakenSlug({ catalogue, target })

  const { chapters, courses, files, lessons, links } = catalogue
  const [removedCourses, removedLinks, removedLessons, removedChapters] = await target.batch([
    ...removals({ catalogue, target }),
    ...upserts({ catalogue, target }),
  ])
  await refuseMissingRows({ catalogue, target })

  return {
    changes: {
      chapters: { copied: chapters.length, removed: removedChapters.length },
      courses: { copied: courses.length, removed: removedCourses.length },
      lessons: { copied: lessons.length, removed: removedLessons.length },
      links: { copied: links.length, removed: removedLinks.length },
    },
    files: files.length,
  }
}
