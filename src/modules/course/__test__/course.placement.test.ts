import { assert, beforeEach, describe, expect, it } from "vite-plus/test"

import { IDS, LESSON_IDS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { exportCourseDocument } from "~/src/modules/course/course.export"
import { readCourseDocument } from "~/src/modules/course/course.import"
import { placeCourses } from "~/src/modules/course/course.placement"
import { readCourseRows } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"

import { jsonFileText } from "~/src/lib/encoding/json-file"

const readWalkthrough = async () => {
  const read = readCourseDocument(jsonFileText(await exportCourseDocument({ courseId: IDS.COURSE })))
  assert(read.outcome === COURSE.IMPORT.VALID, "The exported file does not read back")
  const saved = await readCourseRows()

  return { courses: read.document.courses, rows: saved.courses }
}

const withLessons = ({ courses, slugs }: { readonly courses: Course["documentCourse"][]; readonly slugs: readonly string[] }) =>
  courses.map((entry) => ({
    ...entry,
    chapters: entry.chapters.map((chapter) => {
      const lessons = new Map(chapter.lessons.map((lesson) => [lesson.slug, lesson]))

      return { ...chapter, lessons: slugs.flatMap((slug) => lessons.get(slug) ?? []) }
    }),
  }))

const placesOf = ({ lessons }: Course["placement"]) => lessons.map(({ fields, id }) => ({ id, position: fields.position }))

beforeEach(async () => {
  await seedCatalogue()
})

describe(placeCourses, () => {
  it.each([true, false])("changes neither the document nor the saved rows, removeMissing: %s", async (removeMissing) => {
    const { courses, rows } = await readWalkthrough()
    const reordered = withLessons({ courses, slugs: ["unfinished", "billing", "sessions"] })
    const before = structuredClone({ reordered, rows })

    placeCourses({ courses: reordered, removeMissing, rows })

    expect({ reordered, rows }).toStrictEqual(before)
  })

  it("leaves lessons where they are while their order still holds", async () => {
    const { courses, rows } = await readWalkthrough()

    const placement = placeCourses({ courses: withLessons({ courses, slugs: ["billing", "unfinished"] }), removeMissing: true, rows })

    expect(placement.moved).toStrictEqual([])
    expect(placesOf(placement)).toStrictEqual([
      { id: LESSON_IDS.PAID, position: 1 },
      { id: LESSON_IDS.DRAFT, position: 3 },
    ])
  })

  it("numbers a chapter again when its order changes, with the lessons it keeps at the end", async () => {
    const { courses, rows } = await readWalkthrough()
    const reordered = withLessons({ courses, slugs: ["unfinished", "billing"] })

    const kept = placeCourses({ courses: reordered, removeMissing: false, rows })
    const removed = placeCourses({ courses: reordered, removeMissing: true, rows })

    expect(placesOf(kept)).toStrictEqual([
      { id: LESSON_IDS.DRAFT, position: 1 },
      { id: LESSON_IDS.PAID, position: 2 },
    ])
    expect(kept.moved).toStrictEqual([{ id: LESSON_IDS.PAID_WITHOUT_VIDEO, position: 3 }])
    expect(removed.moved).toStrictEqual([])
  })
})
