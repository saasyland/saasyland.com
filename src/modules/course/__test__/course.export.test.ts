import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { IDS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { exportCourseDocument } from "~/src/modules/course/course.export"
import { lesson } from "~/src/modules/lesson/lesson.schema"

beforeEach(async () => {
  await seedCatalogue()
})

describe(exportCourseDocument, () => {
  it("writes a chapter that has no lessons yet", async () => {
    await db.delete(lesson).where(eq(lesson.chapterId, IDS.CHAPTER_TWO))

    const document = await exportCourseDocument({ courseId: IDS.COURSE })

    expect(
      document.courses.map(({ chapters }) => chapters.map(({ lessons, title }) => ({ lessons: lessons.length, title }))),
    ).toStrictEqual([
      [
        { lessons: 2, title: { "en-US": "First", "pl-PL": "Pierwszy" } },
        { lessons: 0, title: { "en-US": "Second" } },
      ],
    ])
  })
})
