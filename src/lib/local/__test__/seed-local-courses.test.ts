import { env } from "cloudflare:workers"

import { count, eq, ne } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { coverObjectKeys } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { seedLocalCovers, seedLocalCurriculum } from "~/src/lib/local/seed-local-courses"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { present } from "~/src/lib/testing/lib/present"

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
  `Curriculum from ${COURSE.CURRICULUM_FILE}: ${Object.entries(counts)
    .map(([entity, total]) => `${entity} ${outcome(total)}`)
    .join(", ")}; 0 missing videos`

describe(seedLocalCurriculum, () => {
  it("imports the curriculum file once and leaves it unchanged when run again", async () => {
    const created = await seedLocalCurriculum()
    const counts = await tally()

    expect(counts.courses).toBeGreaterThan(0)
    expect(created).toBe(summary({ counts, outcome: (total) => `+${total} ~0 =0` }))
    await expect(seedLocalCurriculum()).resolves.toBe(summary({ counts, outcome: (total) => `+0 ~0 =${total}` }))
  })

  it("refuses a file that is not a course file", async () => {
    const file = `${createContentDirectory({ "courses.json": "{}" })}/courses.json`

    await expect(seedLocalCurriculum(file)).rejects.toThrow(`${file} is not a course file this version can import`)
  })
})

describe(seedLocalCovers, () => {
  it("stores each width of the cover named after a course without one, and leaves the rest alone", async () => {
    await seedLocalCurriculum()
    await db.insert(course).values([
      {
        id: UNCOVERED_ID,
        slug: "no-cover-file",
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "No file." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "No cover file" },
      },
      {
        cover: KEPT_COVER,
        id: COVERED_ID,
        slug: "kept-cover",
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Kept." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Kept cover" },
      },
    ])
    const { courses: curriculum } = await tally()
    const covered = curriculum - ADDED_COURSES

    await expect(seedLocalCovers(env)).resolves.toBe(`Covers from content/courses/covers: ${covered} courses`)
    await expect(seedLocalCovers(env)).resolves.toBe("Covers from content/courses/covers: 0 courses")

    const covers = await db.select({ cover: course.cover }).from(course).where(ne(course.cover, KEPT_COVER))
    const stored = covers.flatMap(({ cover }) => coverObjectKeys(present(cover)))
    const listed = await env.MEDIA.list()

    expect(stored).toHaveLength(covered * COURSE.COVER.WIDTHS.length)
    expect(listed.objects.map(({ key }) => key).toSorted(codeUnitOrder)).toStrictEqual(stored.toSorted(codeUnitOrder))
    await expect(db.select({ cover: course.cover }).from(course).where(eq(course.id, UNCOVERED_ID))).resolves.toStrictEqual([
      { cover: null },
    ])
  })
})
