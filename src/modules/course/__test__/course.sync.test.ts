import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/sqlite-proxy"
import { globSync, readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { describe, expect, it } from "vite-plus/test"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { syncCourses } from "~/src/modules/course/course.sync"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { video } from "~/src/modules/video/video.schema"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const UPDATED_AT = new Date("2026-12-01T10:00:00.000Z")
const COVER = "covers/course-1/cover.webp"
const TEXT = { [I18N.SUPPORTED_LOCALE.EN_US]: "It's here?", [I18N.SUPPORTED_LOCALE.PL_PL]: "Już jest" }

const MIGRATIONS = globSync(`${DRIZZLE_PROJECT.out}/*.sql`)
  .toSorted(codeUnitOrder)
  .map((file) => readFileSync(file, "utf8"))
  .join("\n")

const migratedDatabase = () => {
  const client = new DatabaseSync(":memory:")
  client.exec(MIGRATIONS)

  const answer = ({ params, sql }: { readonly params: readonly unknown[]; readonly sql: string }) => {
    const statement = client.prepare(sql)
    statement.setReturnArrays(true)

    return { rows: statement.all(...testingZodSchemas.statementParameters.parse(params)) }
  }

  return drizzle(
    (sql, params) => Promise.resolve(answer({ params, sql })),
    (statements) => Promise.resolve(statements.map((statement) => answer(statement))),
  )
}

const courseRow = (id: string) => ({
  cover: COVER,
  id,
  slug: id,
  status: COURSE.STATUS.PUBLISHED,
  summary: TEXT,
  title: TEXT,
  updatedAt: UPDATED_AT,
})

const seedCourse = async (database: ReturnType<typeof migratedDatabase>): Promise<void> => {
  await database
    .insert(video)
    .values({ durationMs: 1000, height: 1080, id: "video-1", sizeBytes: 1, title: "Take", updatedAt: UPDATED_AT, width: 1920 })
  await database.insert(course).values(courseRow("course-1"))
  await database.insert(chapter).values({ courseId: "course-1", id: "chapter-1", title: TEXT, updatedAt: UPDATED_AT })
  await database.insert(lesson).values({
    chapterId: "chapter-1",
    courseId: "course-1",
    id: "lesson-1",
    slug: "first",
    summary: TEXT,
    title: TEXT,
    updatedAt: UPDATED_AT,
    videoId: "video-1",
  })
  await database.insert(lessonAttachment).values([
    { id: "link-1", kind: LESSON_ATTACHMENT.KIND.LINK, lessonId: "lesson-1", title: TEXT, updatedAt: UPDATED_AT, url: "https://a.test" },
    { id: "file-1", kind: LESSON_ATTACHMENT.KIND.FILE, lessonId: "lesson-1", objectKey: "a.pdf", title: TEXT, updatedAt: UPDATED_AT },
  ])
}

const NOTHING = { copied: 0, removed: 0 }
const ONE_COPIED = { copied: 1, removed: 0 }

describe(syncCourses, () => {
  it("copies the published courses with their chapters, lessons and links, and leaves out covers, videos and files", async () => {
    const source = migratedDatabase()
    const target = migratedDatabase()
    await seedCourse(source)
    await source.insert(course).values({ ...courseRow("draft"), status: COURSE.STATUS.DRAFT })

    await expect(syncCourses({ source, target })).resolves.toStrictEqual({
      changes: { chapters: ONE_COPIED, courses: ONE_COPIED, lessons: ONE_COPIED, links: ONE_COPIED },
      files: 1,
    })
    await expect(target.select().from(course)).resolves.toMatchObject([{ ...courseRow("course-1"), cover: null }])
    await expect(target.select().from(chapter)).resolves.toStrictEqual(await source.select().from(chapter))
    await expect(target.select().from(lesson)).resolves.toMatchObject([{ id: "lesson-1", updatedAt: UPDATED_AT, videoId: null }])
    await expect(target.select({ id: lessonAttachment.id }).from(lessonAttachment)).resolves.toStrictEqual([{ id: "link-1" }])
  })

  it("updates the rows the target has, whose cover, video and files it keeps", async () => {
    const source = migratedDatabase()
    const target = migratedDatabase()
    await seedCourse(source)
    await seedCourse(target)
    await source.update(course).set({ cover: "covers/other.webp", position: 7, updatedAt: UPDATED_AT }).where(eq(course.id, "course-1"))
    await source.update(lesson).set({ slug: "renamed", videoId: null })

    await syncCourses({ source, target })

    await expect(target.select().from(course)).resolves.toMatchObject([{ cover: COVER, position: 7, updatedAt: UPDATED_AT }])
    await expect(target.select().from(lesson)).resolves.toMatchObject([{ slug: "renamed", videoId: "video-1" }])
    await expect(target.$count(lessonAttachment)).resolves.toBe(2)
  })

  it("removes what the source no longer has or publishes, and no course that the source does not know", async () => {
    const source = migratedDatabase()
    const target = migratedDatabase()
    await seedCourse(source)
    await seedCourse(target)
    await target.insert(course).values([courseRow("retired"), courseRow("only-here")])
    await target.insert(chapter).values({ courseId: "course-1", id: "chapter-2", title: TEXT })
    await target
      .insert(lesson)
      .values({ chapterId: "chapter-1", courseId: "course-1", id: "lesson-2", slug: "second", summary: TEXT, title: TEXT })
    await target
      .insert(lessonAttachment)
      .values({ id: "link-2", kind: LESSON_ATTACHMENT.KIND.LINK, lessonId: "lesson-1", title: TEXT, url: "https://b.test" })
    await source.insert(course).values({ ...courseRow("retired"), status: COURSE.STATUS.DRAFT })

    const { changes } = await syncCourses({ source, target })

    expect(changes).toStrictEqual({
      chapters: { copied: 1, removed: 1 },
      courses: { copied: 1, removed: 1 },
      lessons: { copied: 1, removed: 1 },
      links: { copied: 1, removed: 1 },
    })
    await expect(target.select({ id: course.id }).from(course).orderBy(course.id)).resolves.toStrictEqual([
      { id: "course-1" },
      { id: "only-here" },
    ])
  })

  it("changes nothing when the source publishes no course", async () => {
    const target = migratedDatabase()
    await seedCourse(target)

    await expect(syncCourses({ source: migratedDatabase(), target })).resolves.toStrictEqual({
      changes: { chapters: NOTHING, courses: NOTHING, lessons: NOTHING, links: NOTHING },
      files: 0,
    })
    await expect(target.$count(lesson)).resolves.toBe(1)
  })

  it("stops before it writes when the target has the slug of a published course under another id", async () => {
    const source = migratedDatabase()
    const target = migratedDatabase()
    await seedCourse(source)
    await target.insert(course).values({ ...courseRow("imported"), slug: "course-1" })

    await expect(syncCourses({ source, target })).rejects.toThrow(
      "The course course-1 (imported) has the slug of a published course with another id. Delete it, then run this again.",
    )
    await expect(target.select({ id: course.id }).from(course)).resolves.toStrictEqual([{ id: "imported" }])
  })

  it("fails when the target does not hold every row after the copy", async () => {
    const source = migratedDatabase()
    const target = migratedDatabase()
    await seedCourse(source)
    await target.run("create trigger drop_links before insert on lesson_attachment begin select raise(ignore); end")

    await expect(syncCourses({ source, target })).rejects.toThrow(
      "The target holds 1, 1, 1, 0 of the copied courses, chapters, lessons and links instead of 1, 1, 1, 1. Run this again.",
    )
  })
})
