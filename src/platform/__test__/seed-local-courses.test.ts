import { env } from "cloudflare:workers"

import { count, eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { seedLocalCovers, seedLocalCurriculum } from "~/src/platform/seed-local-courses"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE_CURRICULUM_FILE } from "~/src/modules/course/course.constants"
import { COURSE_COVER_WIDTHS, coverObjectKeys } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { codeUnitOrder } from "~/src/lib/sort-order"

const UNCOVERED_ID = "01960000-0000-7000-8000-00000000c0de"
const COVERED_ID = "01960000-0000-7000-8000-00000000c0ff"
const KEPT_COVER = "covers/kept.webp"
const ADDED_COURSES = 2

const tally = async (): Promise<{ chapters: number; courses: number; lessons: number; links: number }> => {
  const [[chapters], [courses], [lessons], [links]] = await Promise.all([
    db.select({ total: count() }).from(chapter),
    db.select({ total: count() }).from(course),
    db.select({ total: count() }).from(lesson),
    db.select({ total: count() }).from(lessonAttachment),
  ])

  return { chapters: chapters?.total ?? 0, courses: courses?.total ?? 0, lessons: lessons?.total ?? 0, links: links?.total ?? 0 }
}

const summary = ({ counts, outcome }: { readonly counts: Record<string, number>; readonly outcome: (total: number) => string }): string =>
  `Curriculum from ${COURSE_CURRICULUM_FILE}: ${Object.entries(counts)
    .map(([entity, total]) => `${entity} ${outcome(total)}`)
    .join(", ")}; 0 missing videos`

describe("seedLocalCurriculum", () => {
  it("imports the curriculum file once and leaves it unchanged when run again", async () => {
    const created = await seedLocalCurriculum()
    const counts = await tally()

    expect(counts.courses).toBeGreaterThan(0)
    expect(created).toBe(summary({ counts, outcome: (total) => `+${String(total)} ~0 =0` }))
    await expect(seedLocalCurriculum()).resolves.toBe(summary({ counts, outcome: (total) => `+0 ~0 =${String(total)}` }))
  })

  it("refuses a file that is not a course file", async () => {
    const file = `${createContentDirectory({ "courses.json": "{}" })}/courses.json`

    await expect(seedLocalCurriculum(file)).rejects.toThrow(`${file} is not a course file this version can import`)
  })
})

describe("seedLocalCovers", () => {
  it("stores each width of the cover named after a course without one, and leaves the rest alone", async () => {
    await seedLocalCurriculum()
    await db.insert(course).values([
      { id: UNCOVERED_ID, slug: "no-cover-file", summary: { "en-US": "No file." }, title: { "en-US": "No cover file" } },
      { cover: KEPT_COVER, id: COVERED_ID, slug: "kept-cover", summary: { "en-US": "Kept." }, title: { "en-US": "Kept cover" } },
    ])
    const { courses: curriculum } = await tally()
    const covered = curriculum - ADDED_COURSES

    await expect(seedLocalCovers(env)).resolves.toBe(`Covers from content/courses/covers: ${String(covered)} courses`)
    await expect(seedLocalCovers(env)).resolves.toBe("Covers from content/courses/covers: 0 courses")

    const covers = await db.select({ cover: course.cover, id: course.id }).from(course)
    const stored = covers
      .map(({ cover }) => cover)
      .filter((cover) => cover !== null)
      .filter((cover) => cover !== KEPT_COVER)
      .flatMap((cover) => coverObjectKeys(cover))
    const listed = await env.MEDIA.list()

    expect(stored).toHaveLength(covered * COURSE_COVER_WIDTHS.length)
    expect(listed.objects.map(({ key }) => key).toSorted(codeUnitOrder)).toStrictEqual(stored.toSorted(codeUnitOrder))
    await expect(db.select({ cover: course.cover }).from(course).where(eq(course.id, UNCOVERED_ID))).resolves.toStrictEqual([
      { cover: null },
    ])
  })
})
